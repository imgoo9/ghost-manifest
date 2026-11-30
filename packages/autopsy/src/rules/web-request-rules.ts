import * as walk from 'acorn-walk';
import type { RuleContext, Finding, FindingMetadata } from '../types';
import { resolveMemberChain, isChromeAPICall } from '../utils/ast-helpers';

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
        let hasBlocking = false;
        if (extraInfoSpec?.elements) {
          metadata.extraInfoSpec = extraInfoSpec.elements.map((e: any) => e.value);
          hasBlocking = metadata.extraInfoSpec.includes('blocking');
        }
        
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
          
          // Detect conditions in the callback
          if (callbackBody && callbackBody.type === 'BlockStatement') {
            for (const stmt of callbackBody.body) {
              if (stmt.type === 'IfStatement') {
                metadata.conditions!.push('conditional');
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