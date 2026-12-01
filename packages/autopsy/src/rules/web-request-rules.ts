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
            
            // Pattern: !safe (unary not on identifier)
            // Skip - we'll resolve variable assignments separately if needed
            
            // Pattern: from_gmail (identifier directly)
            if (stmt.test.type === 'Identifier') {
              // This is a variable reference; we'll track it and try to resolve it later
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
                    if (test?.type === 'BinaryExpression' && test.left?.type === 'MemberExpression') {
                      const leftChain = resolveMemberChain(test.left);
                      if (leftChain && leftChain.join('.').includes('headers') && leftChain[leftChain.length - 1] === 'name') {
                        if (test.right?.type === 'Literal' && typeof test.right.value === 'string') {
                          const headerName = test.right.value.toLowerCase();
                          // Now look for the inner if checking headers[i].value.indexOf
                          if (innerStmt.consequent?.type === 'BlockStatement') {
                            for (const innerInnerStmt of innerStmt.consequent.body) {
                              if (innerInnerStmt.type === 'IfStatement') {
                                const innerTest = innerInnerStmt.test;
                                if (innerTest?.type === 'BinaryExpression' && innerTest.left?.type === 'CallExpression') {
                                  const call = innerTest.left;
                                  if (call.callee?.type === 'MemberExpression') {
                                    const calleeChain = resolveMemberChain(call.callee);
                                    if (calleeChain && calleeChain.join('.').includes('headers') && calleeChain[calleeChain.length - 1] === 'value' && calleeChain[calleeChain.length - 2] === 'indexOf') {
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
          
          // Add found behaviors to metadata
          for (const b of foundReturnBehaviors) {
            if (!metadata.returnBehaviors!.includes(b)) {
              metadata.returnBehaviors!.push(b);
            }
          }
          
          // Add structured conditions to metadata
          if (extractedConditions.length > 0) {
            for (const cond of extractedConditions) {
              metadata.conditions!.push(cond);
            }
          } else {
            // Fallback: detect conditions in the callback
            if (callbackBody && callbackBody.type === 'BlockStatement') {
              for (const stmt of callbackBody.body) {
                if (stmt.type === 'IfStatement') {
                  metadata.conditions!.push('conditional');
                }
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