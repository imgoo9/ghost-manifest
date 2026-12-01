import * as walk from 'acorn-walk';
import type { RuleContext } from '../types';

/**
 * Detect window usage (not available in service workers)
 * Only applies to background scripts, not content scripts
 */
export function detectWindowUsage(
  context: RuleContext,
  ast: any,
  filePath: string,
  isBackgroundScript: boolean = false
): void {
  if (!isBackgroundScript) {
    return;
  }
  
  walk.simple(ast, {
    Identifier(node: any) {
      if (node.name === 'window') {
        context.findings.push({
          ruleId: 'WINDOW_USAGE',
          severity: 'fatal',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: 'window',
          explanation: 'window object is not available in MV3 service workers.',
          fixRecipe: 'Use self or remove window references entirely.'
        });
      }
    }
  });
}

/**
 * Detect document usage (not available in service workers)
 * Only applies to background scripts, not content scripts
 */
export function detectDocumentUsage(
  context: RuleContext,
  ast: any,
  filePath: string,
  isBackgroundScript: boolean = false
): void {
  if (!isBackgroundScript) {
    return;
  }
  
  walk.simple(ast, {
    Identifier(node: any) {
      if (node.name === 'document') {
        context.findings.push({
          ruleId: 'DOCUMENT_USAGE',
          severity: 'fatal',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: 'document',
          explanation: 'document object is not available in MV3 service workers.',
          fixRecipe: 'Use chrome.runtime.getManifest() or remove DOM-dependent code.'
        });
      }
    }
  });
}

/**
 * Detect localStorage usage (not available in service workers)
 * Only applies to background scripts, not content scripts
 */
export function detectLocalStorage(
  context: RuleContext,
  ast: any,
  filePath: string,
  isBackgroundScript: boolean = false
): void {
  if (!isBackgroundScript) {
    return;
  }
  
  walk.simple(ast, {
    MemberExpression(node: any) {
      // localStorage.getItem, localStorage.setItem, etc.
      if (node.object?.type === 'Identifier' && node.object.name === 'localStorage') {
        context.findings.push({
          ruleId: 'LOCAL_STORAGE',
          severity: 'wound',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: 'localStorage.*',
          explanation: 'localStorage is not available in MV3 service workers.',
          fixRecipe: 'Use chrome.storage.local or indexedDB instead.'
        });
      }
    },
    Identifier(node: any) {
      // var x = localStorage (assignment to variable)
      if (node.name === 'localStorage' && node.parent?.type !== 'MemberExpression') {
        context.findings.push({
          ruleId: 'LOCAL_STORAGE',
          severity: 'wound',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: 'localStorage',
          explanation: 'localStorage is not available in MV3 service workers.',
          fixRecipe: 'Use chrome.storage.local or indexedDB instead.'
        });
      }
    }
  });
}

/**
 * Detect sessionStorage usage (not available in service workers)
 * Only applies to background scripts, not content scripts
 */
export function detectSessionStorage(
  context: RuleContext,
  ast: any,
  filePath: string,
  isBackgroundScript: boolean = false
): void {
  if (!isBackgroundScript) {
    return;
  }
  
  walk.simple(ast, {
    MemberExpression(node: any) {
      if (node.object?.type === 'Identifier' && node.object.name === 'sessionStorage') {
        context.findings.push({
          ruleId: 'SESSION_STORAGE',
          severity: 'wound',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: 'sessionStorage.*',
          explanation: 'sessionStorage is not available in MV3 service workers.',
          fixRecipe: 'Use chrome.storage.session or indexedDB instead.'
        });
      }
    }
  });
}

/**
 * Detect XMLHttpRequest usage (not available in service workers, use fetch)
 * Only applies to background scripts, not content scripts
 */
export function detectXMLHttpRequest(
  context: RuleContext,
  ast: any,
  filePath: string,
  isBackgroundScript: boolean = false
): void {
  if (!isBackgroundScript) {
    return;
  }
  
  walk.simple(ast, {
    NewExpression(node: any) {
      if (node.callee?.type === 'Identifier' && node.callee.name === 'XMLHttpRequest') {
        context.findings.push({
          ruleId: 'XMLHTTPREQUEST_USAGE',
          severity: 'wound',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: 'new XMLHttpRequest(...)',
          explanation: 'XMLHttpRequest is not available in MV3 service workers. Use fetch API instead.',
          fixRecipe: 'Replace XMLHttpRequest with fetch() API.'
        });
      }
    }
  });
}

/**
 * Detect eval() usage (not allowed in MV3 CSP)
 * Applies to all scripts
 */
export function detectEvalUsage(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  walk.simple(ast, {
    CallExpression(node: any) {
      if (node.callee?.type === 'Identifier' && node.callee.name === 'eval') {
        context.findings.push({
          ruleId: 'EVAL_USAGE',
          severity: 'fatal',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: 'eval(...)',
          explanation: 'eval() is not allowed in MV3 extension pages due to CSP restrictions.',
          fixRecipe: 'Refactor code to avoid eval(). Use JSON.parse() or function references instead.'
        });
      }
    }
  });
}

/**
 * Detect new Function() usage (not allowed in MV3 CSP)
 * Applies to all scripts
 */
export function detectNewFunctionUsage(
  context: RuleContext,
  ast: any,
  filePath: string
): void {
  walk.simple(ast, {
    NewExpression(node: any) {
      if (node.callee?.type === 'Identifier' && node.callee.name === 'Function') {
        context.findings.push({
          ruleId: 'NEW_FUNCTION_USAGE',
          severity: 'fatal',
          file: filePath,
          line: node.loc?.start.line || 1,
          snippet: 'new Function(...)',
          explanation: 'new Function() is not allowed in MV3 extension pages due to CSP restrictions.',
          fixRecipe: 'Refactor code to avoid new Function(). Use function references instead.'
        });
      }
    }
  });
}
