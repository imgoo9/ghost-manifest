import * as walk from 'acorn-walk';
import type { RuleContext } from '../types';
import { resolveMemberChain } from '../utils/ast-helpers';

// chrome.extension methods deprecated in MV3
const DEPRECATED_EXTENSION_METHODS: string[] = [
  'getBackgroundPage', 'getURL', 'sendMessage', 'onMessage',
  'sendRequest', 'onRequest', 'getManifest', 'getExtensionTabs',
  'getTab', 'getTabIds', 'getAllWindowSettings'
];

// chrome.tabs methods deprecated in MV3
// (not currently used, but kept for reference)

/**
 * Detect chrome.extension.* API calls
 */
export function detectDeprecatedExtensionAPI(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  const findings = context.findings;
  const apiOccurrences = new Map<string, number>();
  
  walk.simple(ast, {
    CallExpression(node: any) {
      const chain = resolveMemberChain(node.callee);
      if (!chain || chain.length < 3) return;
      
      // Check chrome.extension.method (3-level chain)
      if (chain[0] === 'chrome' && chain[1] === 'extension' && chain.length >= 3) {
        const apiName = String(chain[2]);
        if (DEPRECATED_EXTENSION_METHODS.includes(apiName)) {
          apiOccurrences.set(apiName, (apiOccurrences.get(apiName) || 0) + 1);
          
          findings.push({
            ruleId: 'DEPRECATED_EXTENSION_API',
            severity: 'wound',
            file: filePath,
            line: node.loc?.start.line || 1,
            snippet: `chrome.extension.${apiName}(...)`,
            explanation: `chrome.extension.${apiName} is deprecated in MV3. Use chrome.runtime instead.`,
            fixRecipe: `Replace chrome.extension.${apiName} with chrome.runtime.${apiName === 'getURL' ? 'getURL' : (apiName === 'sendMessage' ? 'sendMessage' : apiName)}`,
            metadata: { apiName: apiName, occurrences: apiOccurrences.get(apiName) || 0 }
          });
        }
      }
    }
  });
}

/**
 * Detect chrome.tabs.executeScript (MV2-only)
 */
export function detectChromeTabsExecuteScript(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  walk.simple(ast, {
    CallExpression(node: any) {
      const chain = resolveMemberChain(node.callee);
      if (!chain || chain.length < 3) return;
      
      if (chain[0] === 'chrome' && chain[1] === 'tabs' && chain[2] === 'executeScript') {
        context.findings.push({
          ruleId: 'CHROME_TABS_EXECUTE_SCRIPT',
          severity: 'wound',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: `chrome.tabs.executeScript(...)`,
          explanation: 'chrome.tabs.executeScript is MV2-only. Use chrome.scripting.executeScript in MV3.',
          fixRecipe: 'Replace chrome.tabs.executeScript with chrome.scripting.executeScript API.'
        });
      }
    }
  });
}

/**
 * Detect chrome.tabs.insertCSS (MV2-only)
 */
export function detectChromeTabsInsertCSS(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  walk.simple(ast, {
    CallExpression(node: any) {
      const chain = resolveMemberChain(node.callee);
      if (!chain || chain.length < 3) return;
      
      if (chain[0] === 'chrome' && chain[1] === 'tabs' && chain[2] === 'insertCSS') {
        context.findings.push({
          ruleId: 'CHROME_TABS_INSERT_CSS',
          severity: 'wound',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: `chrome.tabs.insertCSS(...)`,
          explanation: 'chrome.tabs.insertCSS is MV2-only. Use chrome.scripting.insertCSS in MV3.',
          fixRecipe: 'Replace chrome.tabs.insertCSS with chrome.scripting.insertCSS API.'
        });
      }
    }
  });
}

/**
 * Detect chrome.runtime.getBackgroundPage (fatal)
 */
export function detectGetBackgroundPage(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  walk.simple(ast, {
    CallExpression(node: any) {
      const chain = resolveMemberChain(node.callee);
      if (!chain || chain.length < 3) return;
      
      if (chain[0] === 'chrome' && chain[1] === 'runtime' && chain[2] === 'getBackgroundPage') {
        context.findings.push({
          ruleId: 'GET_BACKGROUND_PAGE',
          severity: 'fatal',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: `chrome.runtime.getBackgroundPage(...)`,
          explanation: 'chrome.runtime.getBackgroundPage returns a persistent window object that is not available with MV3 service workers.',
          fixRecipe: 'Use message passing to communicate with the service worker instead.'
        });
      }
    }
  });
}

/**
 * Detect chrome.browserAction (MV2)
 */
export function detectChromeBrowserAction(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  walk.simple(ast, {
    MemberExpression(node: any) {
      const chain = resolveMemberChain(node);
      if (!chain || chain.length < 3) return;
      
      if (chain[0] === 'chrome' && chain[1] === 'browserAction') {
        context.findings.push({
          ruleId: 'CHROME_BROWSER_ACTION',
          severity: 'wound',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: `chrome.browserAction.*`,
          explanation: 'chrome.browserAction is MV2-only. Use chrome.action in MV3.',
          fixRecipe: 'Replace chrome.browserAction with chrome.action API.'
        });
      }
    }
  });
}

/**
 * Detect chrome.pageAction (MV2)
 */
export function detectChromePageAction(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  walk.simple(ast, {
    MemberExpression(node: any) {
      const chain = resolveMemberChain(node);
      if (!chain || chain.length < 3) return;
      
      if (chain[0] === 'chrome' && chain[1] === 'pageAction') {
        context.findings.push({
          ruleId: 'CHROME_PAGE_ACTION',
          severity: 'wound',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: `chrome.pageAction.*`,
          explanation: 'chrome.pageAction is MV2-only. Use chrome.action in MV3.',
          fixRecipe: 'Replace chrome.pageAction with chrome.action API.'
        });
      }
    }
  });
}