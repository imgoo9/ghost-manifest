import * as walk from 'acorn-walk';
import type { RuleContext, FindingMetadata } from '../types';
import { resolveMemberChain } from '../utils/ast-helpers';

interface FunctionDeclarations {
  [name: string]: any;
}

const WEB_REQUEST_EVENTS = [
  'onBeforeRequest', 'onBeforeSendHeaders', 'onHeadersReceived',
  'onAuthRequired', 'onBeforeRedirect', 'onSendHeaders',
  'onResponseStarted', 'onCompleted', 'onErrorOccurred'
];

/**
 * Detect chrome.webRequest.*.addListener calls
 */
export function detectWebRequestBlocking(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  const findings = context.findings;
  
  walk.simple(ast, {
    CallExpression(node: any) {
      const chain = resolveMemberChain(node.callee);
      if (!chain || chain.length < 4) return;
      
      // Check for chrome.webRequest.<event>.addListener
      const isWebRequestListener = 
        chain[0] === 'chrome' &&
        chain[1] === 'webRequest' &&
        chain.length >= 3 &&
        typeof chain[2] === 'string' &&
        WEB_REQUEST_EVENTS.includes(chain[2]) &&
        chain[3] === 'addListener' &&
        node.arguments.length >= 1;
      
      if (isWebRequestListener) {
        const eventName = chain[2];
        const callback = node.arguments[0];
        const filter = node.arguments[1];
        const extraInfoSpec = node.arguments[2];
        
        const metadata: FindingMetadata = {
          eventName,
          urlPatterns: [],
          resourceTypes: [],
          extraInfoSpec: [],
          returnBehaviors: [],
          conditions: []
        };
        
        // Extract URL patterns from filter
        if (filter?.properties) {
          const urlsProp = filter.properties.find((p: any) => p.key.name === 'urls');
          if (urlsProp?.value?.elements) {
            metadata.urlPatterns = urlsProp.value.elements.map((e: any) => e.value);
          }
          const typesProp = filter.properties.find((p: any) => p.key.name === 'types');
          if (typesProp?.value?.elements) {
            metadata.resourceTypes = typesProp.value.elements.map((e: any) => e.value);
          }
        }
        
        // Extract extraInfoSpec
        if (extraInfoSpec?.type === 'ArrayExpression' && extraInfoSpec.elements) {
          metadata.extraInfoSpec = extraInfoSpec.elements.map((e: any) => e.value ?? '');
        }
        const hasBlocking = Array.isArray(metadata.extraInfoSpec) && metadata.extraInfoSpec.length > 0 && metadata.extraInfoSpec.includes('blocking');
        
        // Only flag blocking listeners
        if (!hasBlocking) {
          return;
        }
        
        // Build a map of named function declarations in the same file for callback resolution
        const functionDeclarations: FunctionDeclarations = {};
        walk.simple(ast, {
          FunctionDeclaration(node: any) {
            if (node.id?.name) {
              functionDeclarations[node.id.name] = node;
            }
          }
        });

        // Resolve callback: if it's an Identifier, look up the FunctionDeclaration
        let callbackBody = callback?.body;
        if (callback?.type === 'Identifier' && functionDeclarations[callback.name]) {
          callbackBody = functionDeclarations[callback.name].body;
        }

        // Analyze callback for return behaviors and conditions (recursive search)
        if (callbackBody) {
          const foundReturnBehaviors: string[] = [];
          const identifiersAssignedBeforeReturn = new Set<string>();
          const extractedConditions: { kind: string; value?: string; header?: string }[] = [];

          // First pass: track variable assignments (var/let/const) and assignments that could be returned
          walk.simple(callbackBody, {
            VariableDeclarator(node: any) {
              if (node.id?.type === 'Identifier' && node.init) {
                identifiersAssignedBeforeReturn.add(node.id.name);
              }
            },
            AssignmentExpression(node: any) {
              if (node.left?.type === 'Identifier') {
                identifiersAssignedBeforeReturn.add(node.left.name);
              }
            }
          });

          // Helper to extract condition from IfStatement
          const extractConditionFromIf = (stmt: any) => {
            if (!stmt.test) return;
            
            // Pattern: req.type == 'image' || req.type === 'image'
            if (stmt.test.type === 'BinaryExpression' && stmt.test.left?.type === 'MemberExpression') {
              const left = stmt.test.left;
              if (left.property?.type === 'Identifier') {
                const propertyName = left.property.name;
                if (propertyName === 'type' && (stmt.test.operator === '==' || stmt.test.operator === '===')) {
                  if (stmt.test.right?.type === 'Literal' && typeof stmt.test.right.value === 'string') {
                    extractedConditions.push({ kind: 'resourceType', value: stmt.test.right.value });
                  }
                }
              }
            }
            
            // Pattern: !safe (unary not on identifier) - negated variable reference
            if (stmt.test.type === 'UnaryExpression' && stmt.test.operator === '!' && stmt.test.argument?.type === 'Identifier') {
              // Track the negated identifier - we'll resolve it later
              extractedConditions.push({ kind: 'negatedIdentifier', value: stmt.test.argument.name });
            }
            
            // Pattern: from_gmail (identifier directly)
            if (stmt.test.type === 'Identifier') {
              extractedConditions.push({ kind: 'identifier', value: stmt.test.name });
            }
            
            // Pattern: && or || combinations
            if (stmt.test.type === 'LogicalExpression') {
              // Recursively extract from both sides
              if (stmt.test.left) extractConditionFromIf({ test: stmt.test.left });
              if (stmt.test.right) extractConditionFromIf({ test: stmt.test.right });
            }
          };
          
          // Helper to extract URL substring check (indexOf pattern)
          const extractUrlCheck = (expr: any): string | null => {
            if (!expr) return null;
            
            // Pattern: req.url.indexOf('safe-img-pbza') > 0
            if (expr.type === 'BinaryExpression' && expr.left?.type === 'CallExpression') {
              const call = expr.left;
              if (call.callee?.type === 'MemberExpression') {
                const calleeChain = resolveMemberChain(call.callee);
                if (calleeChain && calleeChain.join('.') === 'req.url.indexOf' && call.arguments.length >= 1) {
                  const arg = call.arguments[0];
                  if (arg?.type === 'Literal' && typeof arg.value === 'string') {
                    return arg.value;
                  }
                }
              }
            }
            return null;
          };

          // Helper to extract header check
          const extractHeaderCheck = (stmt: any): { header: string; value: string } | null => {
            // Look for the pattern:
            // for(var i = 0; i < headers.length; i++) {
            //   if(headers[i].name.toLowerCase() == 'referer'){
            //     if(headers[i].value.indexOf('//mail.google.com/') > 0){
            //       from_gmail = true;
            //       break;
            //     }
            //   }
            // }
            
            // Check if this is a ForStatement
            if (stmt.type === 'ForStatement') {
              // Look inside the body for nested IfStatements
              if (stmt.body?.type === 'BlockStatement') {
                for (const innerStmt of stmt.body.body) {
                  if (innerStmt.type === 'IfStatement') {
                    // Check if it's checking headers[i].name
                    const test = innerStmt.test;
                    
                    // Extract header name from the test.left (could be MemberExpression or CallExpression)
                    let headerName: string | null = null;
                    let leftChain: string[] = [];
                    
                    if (test?.type === 'BinaryExpression' && test.left) {
                      if (test.left.type === 'MemberExpression') {
                        leftChain = resolveMemberChain(test.left) || [];
                      } else if (test.left.type === 'CallExpression') {
                        // For headers[i].name.toLowerCase() == 'referer'
                        // The callee is a MemberExpression (headers[i].name)
                        const callee = test.left.callee;
                        if (callee?.type === 'MemberExpression') {
                          leftChain = resolveMemberChain(callee) || [];
                        }
                      }
                      
                      // The element before 'toLowerCase' should be 'name'
                      const toLowerIndex = leftChain.findIndex((part: string) => part === 'toLowerCase');
                      if (toLowerIndex !== undefined && toLowerIndex > 0) {
                        const nameElement = leftChain[toLowerIndex - 1];
                        if (nameElement === 'name' && test.right?.type === 'Literal' && typeof test.right.value === 'string') {
                          headerName = test.right.value.toLowerCase();
                        }
                      } else if (leftChain[leftChain.length - 1] === 'name' && test.right?.type === 'Literal' && typeof test.right.value === 'string') {
                        // Direct check: headers[i].name == 'referer'
                        headerName = test.right.value.toLowerCase();
                      }
                    }
                    
                    // Now look for the inner if checking headers[i].value.indexOf
                    if (headerName && innerStmt.consequent?.type === 'BlockStatement') {
                      for (const innerInnerStmt of innerStmt.consequent.body) {
                        if (innerInnerStmt.type === 'IfStatement') {
                          const innerTest = innerInnerStmt.test;
                          if (innerTest?.type === 'BinaryExpression' && innerTest.left?.type === 'CallExpression') {
                            const call = innerTest.left;
                            if (call.callee?.type === 'MemberExpression') {
                              const calleeChain = resolveMemberChain(call.callee);
                              // The chain is [ 'headers', 'i', 'value', 'indexOf' ]
                              // Check: second-to-last is 'value' AND last is 'indexOf'
                              if (calleeChain && calleeChain.join('.').includes('headers') && 
                                  calleeChain.length >= 2 && 
                                  calleeChain[calleeChain.length - 2] === 'value' && 
                                  calleeChain[calleeChain.length - 1] === 'indexOf') {
                                if (call.arguments.length >= 1 && call.arguments[0]?.type === 'Literal' && typeof call.arguments[0].value === 'string') {
                                  return { header: headerName, value: call.arguments[0].value };
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
            
            // Also check direct IfStatement pattern (simpler case)
            if (stmt.type === 'IfStatement') {
              const test = stmt.test;
              if (test?.type === 'BinaryExpression' && test.left?.type === 'CallExpression') {
                const call = test.left;
                if (call.callee?.type === 'MemberExpression') {
                  const calleeChain = resolveMemberChain(call.callee);
                  if (calleeChain && calleeChain.join('.').includes('headers') && calleeChain[calleeChain.length - 1] === 'value' && calleeChain[calleeChain.length - 2] === 'indexOf') {
                    if (call.arguments.length >= 1 && call.arguments[0]?.type === 'Literal' && typeof call.arguments[0].value === 'string') {
                      return { header: 'unknown', value: call.arguments[0].value };
                    }
                  }
                }
              }
            }
            
            return null;
          };
          
          // Helper to resolve identifier to URL check pattern
          const resolveIdentifierToUrlCheck = (identifierName: string, callbackBody: any): { kind: string; value: string } | null => {
            let foundAssignment: any = null;
            
            // Look for var/let/const assignment: var safe = req.url.indexOf('...') > 0
            walk.simple(callbackBody, {
              VariableDeclarator(node: any) {
                if (node.id?.type === 'Identifier' && node.id.name === identifierName && node.init) {
                  foundAssignment = node.init;
                }
              },
              AssignmentExpression(node: any) {
                if (node.left?.type === 'Identifier' && node.left.name === identifierName && node.right) {
                  foundAssignment = node.right;
                }
              }
            });
            
            if (foundAssignment) {
              // Check if it's a comparison: req.url.indexOf('...') > 0
              // The assignment could be a BinaryExpression (safe = req.url.indexOf(...) > 0)
              // Or a ConditionalExpression (safe = req.url.indexOf(...) > 0 ? true : false)
              let checkExpr: any = foundAssignment;
              if (foundAssignment.type === 'ConditionalExpression') {
                checkExpr = foundAssignment.test;
              }
              
              if (checkExpr.type === 'BinaryExpression') {
                const left = checkExpr.left;
                if (left?.type === 'CallExpression' && left.callee?.type === 'MemberExpression') {
                  const calleeChain = resolveMemberChain(left.callee);
                  if (calleeChain && calleeChain.join('.').includes('url') && calleeChain[calleeChain.length - 1] === 'indexOf') {
                    if (left.arguments.length >= 1 && left.arguments[0]?.type === 'Literal' && typeof left.arguments[0].value === 'string') {
                      // The condition is "indexOf > 0" which means the string is present
                      // But if this identifier is negated (!safe), we want urlNotContains
                      return { kind: 'urlContains', value: left.arguments[0].value };
                    }
                  }
                }
              }
            }
            
            return null;
          };
          
          // Helper to resolve identifier to header check pattern
          const resolveIdentifierToHeaderCheck = (identifierName: string, callbackBody: any): { kind: string; header: string; value: string } | null => {
            // We need to look for where this identifier is set to true inside a header-checking loop
            // Pattern: for(...) { if(headers[i].name == 'referer') { if(headers[i].value.indexOf('...')) { from_gmail = true; } } }
            
            // Walk through the body to find assignments to this identifier
            let foundHeaderCheck: { kind: string; header: string; value: string } | null = null;
            
            walk.simple(callbackBody, {
              ForStatement(node: any) {
                // This is a for loop over headers
                const headerCheck = extractHeaderCheck(node);
                if (headerCheck) {
                  foundHeaderCheck = { kind: 'headerContains', ...headerCheck };
                }
              },
              AssignmentExpression(node: any) {
                if (node.left?.type === 'Identifier' && node.left.name === identifierName && node.right?.type === 'Literal' && node.right.value === true) {
                  // This is where from_gmail = true is set
                  // The for loop should be in the parent scope - we already captured it via extractHeaderCheck
                }
              }
            });
            
            if (foundHeaderCheck) {
              return foundHeaderCheck;
            }
            
            return null;
          };

          const analyzeNode = (n: any) => {
            if (!n) return;

            // Handle ReturnStatement with ObjectExpression
            if (n.type === 'ReturnStatement' && n.argument?.type === 'ObjectExpression') {
              for (const prop of n.argument.properties) {
                // Handle both Identifier (prop.key.name) and Literal (prop.key.value)
                let keyName: string | undefined;
                if (prop.key?.type === 'Identifier') {
                  keyName = prop.key.name;
                } else if (prop.key?.type === 'Literal') {
                  keyName = String(prop.key.value);
                }

                if (keyName === 'cancel') foundReturnBehaviors.push('cancel');
                if (keyName === 'redirectUrl') foundReturnBehaviors.push('redirectUrl');
                if (keyName === 'requestHeaders') foundReturnBehaviors.push('modifyHeaders');
                if (keyName === 'responseHeaders') foundReturnBehaviors.push('modifyHeaders');
              }
            }

            // Handle ReturnStatement with Identifier: check if it's one of the tracked identifiers
            if (n.type === 'ReturnStatement' && n.argument?.type === 'Identifier') {
              if (identifiersAssignedBeforeReturn.has(n.argument.name)) {
                // This identifier was assigned before return; we need to infer return behaviors
                // by checking the assignment expressions that set properties on it
                walk.simple(callbackBody, {
                  AssignmentExpression(assignNode: any) {
                    if (
                      assignNode.left?.type === 'MemberExpression' &&
                      assignNode.left.object?.type === 'Identifier' &&
                      assignNode.left.object.name === n.argument.name
                    ) {
                      // Property assigned on the returned identifier
                      let keyName: string | undefined;
                      if (assignNode.left.property?.type === 'Identifier') {
                        keyName = assignNode.left.property.name;
                      } else if (assignNode.left.property?.type === 'Literal') {
                        keyName = String(assignNode.left.property.value);
                      }

                      if (keyName === 'cancel') foundReturnBehaviors.push('cancel');
                      if (keyName === 'redirectUrl') foundReturnBehaviors.push('redirectUrl');
                      if (keyName === 'requestHeaders') foundReturnBehaviors.push('modifyHeaders');
                      if (keyName === 'responseHeaders') foundReturnBehaviors.push('modifyHeaders');
                    }
                  }
                });
              }
            }

            // Handle IfStatement - recursively analyze consequent and alternate
            if (n.type === 'IfStatement') {
              // Extract structured guards from this IfStatement
              if (n.test) {
                // Extract resourceType check
                if (n.test.type === 'BinaryExpression' || n.test.type === 'LogicalExpression') {
                  extractConditionFromIf(n);
                }
                
                // Extract URL substring check (safe variable pattern)
                if (n.test.type === 'LogicalExpression' && n.test.operator === '&&') {
                  // Check left side for URL check
                  const urlCheck = extractUrlCheck(n.test.left);
                  if (urlCheck) {
                    extractedConditions.push({ kind: 'urlNotContains', value: urlCheck });
                  }
                  
                  // Check right side for URL check
                  const urlCheckRight = extractUrlCheck(n.test.right);
                  if (urlCheckRight) {
                    extractedConditions.push({ kind: 'urlNotContains', value: urlCheckRight });
                  }
                  
                  // Check for header checks inside ForStatement in consequent
                  if (n.consequent?.type === 'BlockStatement') {
                    for (const stmt of n.consequent.body) {
                      const headerCheck = extractHeaderCheck(stmt);
                      if (headerCheck) {
                        extractedConditions.push({ kind: 'headerContains', header: headerCheck.header, value: headerCheck.value });
                      }
                    }
                  }
                }
              }
              
              if (n.consequent) analyzeNode(n.consequent);
              if (n.alternate) analyzeNode(n.alternate);
            }

            // Walk child nodes (skip non-node objects)
            for (const key of Object.keys(n)) {
              if (key === 'loc' || key === 'start' || key === 'end' || key === 'range') continue;
              const child = n[key];
              if (Array.isArray(child)) {
                child.forEach(analyzeNode);
              } else if (child && typeof child === 'object' && child.type) {
                analyzeNode(child);
              }
            }
          };
          analyzeNode(callbackBody);
          
          // Resolve negated identifiers and header identifiers to their patterns
          const resolvedConditions: typeof extractedConditions = [];
          for (const cond of extractedConditions) {
            if (cond.kind === 'negatedIdentifier' && cond.value) {
              // Resolve negated identifier to URL check
              const urlCheck = resolveIdentifierToUrlCheck(cond.value, callbackBody);
              if (urlCheck) {
                resolvedConditions.push({ kind: 'urlNotContains', value: urlCheck.value });
              }
            } else if (cond.kind === 'identifier' && cond.value) {
              // Resolve identifier to header check
              const headerCheck = resolveIdentifierToHeaderCheck(cond.value, callbackBody);
              if (headerCheck) {
                resolvedConditions.push(headerCheck);
              } else {
                // Also try URL check for identifier
                const urlCheck = resolveIdentifierToUrlCheck(cond.value, callbackBody);
                if (urlCheck) {
                  resolvedConditions.push(urlCheck);
                }
              }
            } else {
              resolvedConditions.push(cond);
            }
          }
          
          // Add found behaviors to metadata
          for (const b of foundReturnBehaviors) {
            if (!metadata.returnBehaviors!.includes(b)) {
              metadata.returnBehaviors!.push(b);
            }
          }
          
          // Add structured conditions to metadata
          if (resolvedConditions.length > 0) {
            for (const cond of resolvedConditions) {
              const condKey = `${cond.kind}:${cond.value || ''}:${cond.header || ''}`;
              const existingKey = metadata.conditions!.map(c => {
                if (typeof c === 'string') return c;
                return `${c.kind}:${c.value || ''}:${c.header || ''}`;
              }).find(k => k === condKey);
              if (!existingKey) {
                metadata.conditions!.push(cond);
              }
            }
          }
        }
        
        // Classify as dynamic header rewrite if requestHeaders modification detected
        if (metadata.returnBehaviors?.includes('modifyHeaders')) {
          metadata.classification = 'dynamic header rewrite';
        }
        
        findings.push({
          ruleId: 'WEB_REQUEST_BLOCKING_LISTENER',
          severity: 'fatal',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: `chrome.webRequest.${eventName}.addListener(...)`,
          explanation: `Blocking webRequest listener on ${eventName} requires declarativeNetRequest in MV3.`,
          fixRecipe: 'Use declarativeNetRequest API with declarativeNetRequestWithHostAccess permission instead.',
          metadata
        });
      }
    }
  });
}
