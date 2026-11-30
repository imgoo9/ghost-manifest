import type * as ESTree from 'estree';

/**
 * Resolves a member expression chain to an array of property names.
 * 
 * Examples:
 * - `resolveMemberChain({type: 'Identifier', name: 'chrome'})` returns `['chrome']`
 * - `resolveMemberChain({type: 'MemberExpression', ...})` for `chrome.webRequest` returns `['chrome', 'webRequest']`
 * - `resolveMemberChain({type: 'MemberExpression', ...})` for `chrome.webRequest.onBeforeSendHeaders.addListener` returns `['chrome', 'webRequest', 'onBeforeSendHeaders', 'addListener']`
 * 
 * @param node - The ESTree node to resolve
 * @returns An array of property names if the node is a valid member chain, null otherwise
 */
export function resolveMemberChain(node: ESTree.Node): string[] | null {
  if (node.type === 'Identifier') {
    return [node.name];
  }
  
  if (node.type === 'MemberExpression') {
    const objectChain = resolveMemberChain(node.object);
    if (!objectChain) {
      return null;
    }
    
    if (node.property.type === 'Identifier') {
      return [...objectChain, node.property.name];
    }
    
    // Non-identifier property (computed member expression like foo['bar'])
    return null;
  }
  
  // Not a valid member chain node
  return null;
}

/**
 * Checks if a CallExpression matches a specific Chrome API pattern.
 * 
 * Matches patterns like `chrome.namespace.api.method(args)` (4 levels) or
 * `chrome.extension.method(args)` (3 levels for some extension APIs).
 * 
 * @param node - The ESTree node to check
 * @param namespace - The expected namespace (e.g., 'webRequest') or 'extension' for 3-level patterns
 * @param api - The expected API name (e.g., 'onBeforeSendHeaders') - for 3-level patterns, this is the method
 * @param method - The expected method name (e.g., 'addListener') - for 3-level patterns, this is ignored
 * @returns True if the node is a CallExpression matching the pattern, false otherwise
 * 
 * @example
 * ```typescript
 * // For: chrome.webRequest.onBeforeSendHeaders.addListener(callback, filters, options)
 * isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
 * // Returns: true (4 levels: chrome -> webRequest -> onBeforeSendHeaders -> addListener)
 * 
 * // For: chrome.extension.getBackgroundPage()
 * isChromeAPICall(node, 'extension', 'getBackgroundPage', 'getBackgroundPage');
 * // Returns: true (3 levels: chrome -> extension -> getBackgroundPage)
 * 
 * // For: chrome.runtime.sendMessage()
 * isChromeAPICall(node, 'runtime', 'sendMessage', 'sendMessage');
 * // Returns: false (3 levels, but runtime is not a namespace that uses 3-level patterns)
 * ```
 */
export function isChromeAPICall(node: ESTree.Node, namespace: string, api: string, method: string): boolean {
  if (node.type !== 'CallExpression') {
    return false;
  }
  
  const chain = resolveMemberChain(node.callee);
  if (!chain) {
    return false;
  }
  
  // Handle both 3-level (chrome.extension.method) and 4-level (chrome.namespace.api.method) patterns
  if (chain.length === 3) {
    // 3-level pattern: chrome.extension.method
    return (
      chain[0] === 'chrome' &&
      chain[1] === namespace &&
      chain[2] === api
    );
  }
  
  if (chain.length === 4) {
    // 4-level pattern: chrome.namespace.api.method
    return (
      chain[0] === 'chrome' &&
      chain[1] === namespace &&
      chain[2] === api &&
      chain[3] === method
    );
  }
  
  // Any other chain length doesn't match
  return false;
}
