import type { RuleDefinition, RuleContext } from '../types';
import * as manifestRules from './manifest-rules';
import * as webRequestRules from './web-request-rules';
import * as deprecatedApiRules from './deprecated-api-rules';
import * as serviceWorkerRules from './service-worker-rules';

/**
 * Rule registry containing all detection rules
 */
export const RULE_REGISTRY = new Map([
  // Manifest rules
  ['MANIFEST_VERSION', {
    id: 'MANIFEST_VERSION',
    severity: 'fatal',
    detector: manifestRules.detectManifestVersion as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['BACKGROUND_SCRIPTS', {
    id: 'BACKGROUND_SCRIPTS',
    severity: 'fatal',
    detector: manifestRules.detectBackgroundScripts as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['BACKGROUND_PERSISTENT', {
    id: 'BACKGROUND_PERSISTENT',
    severity: 'wound',
    detector: manifestRules.detectBackgroundPersistent as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['BROWSER_ACTION', {
    id: 'BROWSER_ACTION',
    severity: 'wound',
    detector: manifestRules.detectBrowserAction as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['PAGE_ACTION', {
    id: 'PAGE_ACTION',
    severity: 'wound',
    detector: manifestRules.detectPageAction as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['WEB_REQUEST_BLOCKING', {
    id: 'WEB_REQUEST_BLOCKING',
    severity: 'fatal',
    detector: manifestRules.detectWebRequestBlocking as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['HOST_PERMISSIONS', {
    id: 'HOST_PERMISSIONS',
    severity: 'wound',
    detector: manifestRules.detectHostPermissions as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['CSP_STRING_FORMAT', {
    id: 'CSP_STRING_FORMAT',
    severity: 'wound',
    detector: manifestRules.detectCSPStringFormat as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['CSP_UNSAFE_EVAL', {
    id: 'CSP_UNSAFE_EVAL',
    severity: 'fatal',
    detector: manifestRules.detectCSPUnsafeEval as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  ['WEB_ACCESSIBLE_RESOURCES_ARRAY', {
    id: 'WEB_ACCESSIBLE_RESOURCES_ARRAY',
    severity: 'wound',
    detector: manifestRules.detectWebAccessibleResourcesArray as (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void,
    scope: 'manifest',
    requiresScriptType: false
  }],
  
  // Script rules - webRequest
  ['WEB_REQUEST_BLOCKING_LISTENER', {
    id: 'WEB_REQUEST_BLOCKING_LISTENER',
    severity: 'fatal',
    detector: webRequestRules.detectWebRequestBlocking,
    scope: 'script',
    requiresScriptType: false
  }],
  ['DEPRECATED_EXTENSION_API', {
    id: 'DEPRECATED_EXTENSION_API',
    severity: 'wound',
    detector: deprecatedApiRules.detectDeprecatedExtensionAPI,
    scope: 'script',
    requiresScriptType: false
  }],
  ['CHROME_TABS_EXECUTE_SCRIPT', {
    id: 'CHROME_TABS_EXECUTE_SCRIPT',
    severity: 'wound',
    detector: deprecatedApiRules.detectChromeTabsExecuteScript,
    scope: 'script',
    requiresScriptType: false
  }],
  ['GET_BACKGROUND_PAGE', {
    id: 'GET_BACKGROUND_PAGE',
    severity: 'fatal',
    detector: deprecatedApiRules.detectGetBackgroundPage,
    scope: 'script',
    requiresScriptType: false
  }],
  ['CHROME_BROWSER_ACTION', {
    id: 'CHROME_BROWSER_ACTION',
    severity: 'wound',
    detector: deprecatedApiRules.detectChromeBrowserAction,
    scope: 'script',
    requiresScriptType: false
  }],
  ['CHROME_PAGE_ACTION', {
    id: 'CHROME_PAGE_ACTION',
    severity: 'wound',
    detector: deprecatedApiRules.detectChromePageAction,
    scope: 'script',
    requiresScriptType: false
  }],
  
  // Service worker incompatibility rules (background scripts only)
  ['WINDOW_USAGE', {
    id: 'WINDOW_USAGE',
    severity: 'fatal',
    detector: serviceWorkerRules.detectWindowUsage,
    scope: 'script',
    requiresScriptType: true
  }],
  ['DOCUMENT_USAGE', {
    id: 'DOCUMENT_USAGE',
    severity: 'fatal',
    detector: serviceWorkerRules.detectDocumentUsage,
    scope: 'script',
    requiresScriptType: true
  }],
  ['LOCAL_STORAGE', {
    id: 'LOCAL_STORAGE',
    severity: 'wound',
    detector: serviceWorkerRules.detectLocalStorage,
    scope: 'script',
    requiresScriptType: true
  }],
  ['SESSION_STORAGE', {
    id: 'SESSION_STORAGE',
    severity: 'wound',
    detector: serviceWorkerRules.detectSessionStorage,
    scope: 'script',
    requiresScriptType: true
  }],
  ['XMLHTTPREQUEST_USAGE', {
    id: 'XMLHTTPREQUEST_USAGE',
    severity: 'wound',
    detector: serviceWorkerRules.detectXMLHttpRequest,
    scope: 'script',
    requiresScriptType: true
  }],
  ['EVAL_USAGE', {
    id: 'EVAL_USAGE',
    severity: 'fatal',
    detector: serviceWorkerRules.detectEvalUsage,
    scope: 'script',
    requiresScriptType: false
  }],
  ['NEW_FUNCTION_USAGE', {
    id: 'NEW_FUNCTION_USAGE',
    severity: 'fatal',
    detector: serviceWorkerRules.detectNewFunctionUsage,
    scope: 'script',
    requiresScriptType: false
  }]
]) as unknown as Map<string, RuleDefinition>;

/**
 * Get all manifest-scoped rules
 */
export function getManifestRules(): RuleDefinition[] {
  return Array.from(RULE_REGISTRY.values()).filter(r => r.scope === 'manifest');
}

/**
 * Get all script-scoped rules
 */
export function getScriptRules(): RuleDefinition[] {
  return Array.from(RULE_REGISTRY.values()).filter(r => r.scope === 'script');
}
