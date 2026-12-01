// Core types for the Autopsy static analyzer

/**
 * Severity classification for findings
 * - 'fatal': Blocks extension execution in MV3
 * - 'wound': Degrades functionality but doesn't block
 * - 'scar': Deprecated but still works (info only)
 */
export type Severity = 'fatal' | 'wound' | 'scar';

/**
 * A single detected incompatibility with full diagnostic information
 */
export interface Finding {
  ruleId: string;           // Unique identifier (e.g. "WEB_REQUEST_BLOCKING_LISTENER")
  severity: Severity;       // 'fatal' | 'wound' | 'scar'
  file: string;             // Relative path from extension root (e.g. "bg.js")
  line: number;             // 1-indexed line number where issue occurs
  snippet: string;          // Source code excerpt (3-5 lines)
  explanation: string;      // Plain-English description of the problem
  fixRecipe: string;        // Migration guidance from mv3-rules.md
  metadata?: FindingMetadata; // Rule-specific structured data
}

/**
 * Rule-specific metadata for findings
 * Different rules populate different fields based on their detection logic
 */
export interface FindingMetadata {
  // For WEB_REQUEST_BLOCKING_LISTENER
  eventName?: string;              // e.g. "onBeforeSendHeaders"
  urlPatterns?: string[];          // e.g. ["*://*.google.com/*"]
  resourceTypes?: string[];        // e.g. ["image", "xmlhttprequest"]
  extraInfoSpec?: string[];        // e.g. ["blocking", "requestHeaders"]
  returnBehaviors?: string[];      // e.g. ["cancel", "modifyHeaders"]
  conditions?: Array<{kind: string; value?: string; header?: string}>;  // e.g. [{kind:'resourceType', value:'image'}, {kind:'urlNotContains', value:'safe-img-pbza'}]
  classification?: string;         // e.g. "dynamic header rewrite"
  
  // For DEPRECATED_EXTENSION_API
  apiName?: string;                // e.g. "getBackgroundPage"
  replacement?: string;            // e.g. "chrome.runtime.sendMessage"
  occurrences?: number;            // Count of occurrences in this file
  
  // For CSP, DOM storage, etc.
  apiType?: string;                // e.g. "localStorage", "sessionStorage"
  
  // For PARSE_ERROR
  errorMessage?: string;           // acorn error message
}

/**
 * The final report structure produced by the analyzer
 */
export interface AutopsyReport {
  extensionName: string;   // From manifest.json "name"
  extensionVersion: string; // From manifest.json "version"
  findings: Finding[];     // All detected incompatibilities
  summary: {
    total: number;         // Total finding count
    fatal: number;         // Count of fatal findings
    wound: number;         // Count of wound findings
    scar: number;          // Count of scar findings
  };
}

/**
 * Parsed manifest.json structure
 */
export interface ManifestData {
  manifestVersion: number;
  name: string;
  version: string;
  permissions: string[];
  hostPermissions?: string[];  // MV3 only
  background?: {
    scripts?: string[];        // MV2
    page?: string;             // MV2
    persistent?: boolean;      // MV2
    serviceWorker?: string;    // MV3
    type?: string;             // MV3: "module"
  };
  browserAction?: object;      // MV2
  pageAction?: object;         // MV2
  action?: object;             // MV3
  contentSecurityPolicy?: string | {  // MV2 string, MV3 object
    extension_pages?: string;
    sandbox?: string;
  };
  webAccessibleResources?: string[] | Array<{  // MV2 array, MV3 object array
    resources: string[];
    matches: string[];
  }>;
  contentScripts?: Array<{
    matches: string[];
    js?: string[];
    css?: string[];
  }>;
}

/**
 * Context passed to rule detectors
 * Contains extension-wide state and accumulates findings
 */
export interface RuleContext {
  extensionRoot: string;       // Absolute path to extension directory
  manifestData: ManifestData;  // Parsed manifest.json
  findings: Finding[];         // Accumulator for detected issues
}

/**
 * Function type for rule detection logic
 * Detectors examine AST nodes or manifest data and add findings to context
 */
export type RuleDetector = (
  context: RuleContext,
  ast?: any,        // ESTree AST node (acorn format)
  filePath?: string // Relative path from extension root
) => void;

/**
 * Rule definition that maps rule ID to detection logic
 */
export interface RuleDefinition {
  id: string;           // Unique rule identifier (e.g. "WEB_REQUEST_BLOCKING_LISTENER")
  severity: Severity;   // Impact classification
  detector: (context: RuleContext, ast?: any, filePath?: string, isBackgroundScript?: boolean) => void; // Detection function
  scope: 'manifest' | 'script';  // Which pipeline stage applies this rule
  requiresScriptType?: boolean;  // Whether the rule needs to know if it's a background script
}

/**
 * Migration rule from mv3-rules.md
 */
export interface MigrationRule {
  sectionName: string;
  mv2: string;
  mv3: string;
  source?: string;
}

/**
 * CLI argument options
 */
export interface CliOptions {
  json: boolean;
  summary: boolean;
  output?: string;
  help: boolean;
}
