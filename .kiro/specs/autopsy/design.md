# Design Document: Autopsy

## Overview

Autopsy is a static analysis tool that parses unpacked Manifest V2 Chrome extensions and produces a structured diagnostic report identifying every incompatibility that prevents the extension from running in modern Chrome. It serves as the first step in the Ghost Manifest resurrection workflow: given an MV2 extension directory, Autopsy produces an actionable "cause-of-death" report with file:line references, code snippets, severity classifications, and official MV3 migration recipes.

The tool operates in two modes:
1. **Library:** Exported `analyzeExtension(path)` function returning a Promise<AutopsyReport>
2. **CLI:** `ghost-autopsy <dir> [--json] [--output <file>]` command-line interface

The analyzer parses manifest.json, discovers background scripts (including those referenced from background HTML pages), parses all JavaScript using acorn, walks ASTs to detect incompatible API patterns, and produces findings with rule IDs, severity levels, source locations, snippets, explanations, and fix recipes derived from `.kiro/steering/mv3-rules.md`.

Autopsy is designed to be deterministic: given the same input extension directory, it always produces the same findings in the same order. This determinism enables reliable testing and comparison across different tool versions.

## Architecture

Autopsy follows a pipeline architecture with four stages:

```mermaid
graph LR
    A[Extension Directory] --> B[Manifest Parser]
    B --> C[Script Discovery]
    C --> D[AST Analysis]
    D --> E[Rule Engine]
    E --> F[Report Generator]
    F --> G[Autopsy Report]
```

### Pipeline Stages

1. **Manifest Parser**: Reads and validates manifest.json, extracts metadata (name, version), and applies manifest-level rules (manifest_version, background scripts, permissions, CSP).

2. **Script Discovery**: Identifies all JavaScript files to analyze:
   - Background scripts from `background.scripts` array
   - Background page HTML parsing to extract `<script src="...">` references
   - Content scripts from `content_scripts[].js` arrays
   - Popup and options page scripts (if referenced in manifest)

3. **AST Analysis**: Parses each discovered JavaScript file with acorn, producing an ESTree-compliant AST. Handles parse errors gracefully by emitting a PARSE_ERROR finding.

4. **Rule Engine**: Walks ASTs using acorn-walk, detecting incompatible patterns:
   - `chrome.webRequest.*` blocking listeners with detailed callback behavior extraction
   - Deprecated `chrome.extension.*` APIs
   - Service worker incompatibilities (`window`, `document`, `localStorage`, etc.)
   - Code injection APIs (`executeScript`, `insertCSS` with `code` parameter)
   - Forbidden constructs (`eval`, `new Function`)

5. **Report Generator**: Aggregates findings from all rules, deduplicates, sorts by file and line number, and formats output as JSON or human-readable summary.

### Error Handling Philosophy

Autopsy adopts a "fail-open" approach: when encountering partial failures (missing files, parse errors), it emits diagnostic findings and continues analysis. Only catastrophic failures (missing manifest.json, unreadable extension directory) cause the tool to exit with an error code.

## Components and Interfaces

### Module Layout (packages/autopsy/src)

```
packages/autopsy/
├── src/
│   ├── index.ts              # Library entry point: exports analyzeExtension + types
│   ├── cli.ts                # CLI entry point: argument parsing, stdio handling
│   ├── types.ts              # TypeScript types: Finding, AutopsyReport, Severity
│   ├── pipeline/
│   │   ├── manifest-parser.ts        # Stage 1: manifest.json parsing + manifest rules
│   │   ├── script-discovery.ts       # Stage 2: resolve all JS files to analyze
│   │   ├── ast-analyzer.ts           # Stage 3: acorn parsing + acorn-walk orchestration
│   │   ├── rule-engine.ts            # Stage 4: apply all detection rules
│   │   └── report-generator.ts       # Stage 5: format output
│   ├── rules/
│   │   ├── registry.ts               # Rule registry: maps rule IDs to detection functions
│   │   ├── manifest-rules.ts         # Manifest-level rules (MV version, permissions, CSP)
│   │   ├── web-request-rules.ts      # chrome.webRequest blocking detection
│   │   ├── deprecated-api-rules.ts   # chrome.extension.*, chrome.tabs.executeScript
│   │   ├── service-worker-rules.ts   # window, document, localStorage, eval
│   │   └── migration-recipes.ts      # Load + lookup MV3 migration rules from steering
│   ├── utils/
│   │   ├── ast-helpers.ts            # Member chain resolution (chrome.foo.bar.baz)
│   │   ├── html-parser.ts            # Extract <script src> from HTML strings
│   │   ├── snippet-extractor.ts      # Read file + extract N lines around target line
│   │   └── path-resolver.ts          # Resolve relative paths within extension directory
│   └── __tests__/
│       ├── specimens/
│       │   ├── pixelblock.test.ts    # Specimen-based acceptance tests
│       │   └── fake-request-header.test.ts
│       └── properties/
│           └── determinism.test.ts   # Property-based tests with fast-check
└── package.json
```

### Core Types

```typescript
// types.ts
export type Severity = 'fatal' | 'wound' | 'scar';

export interface Finding {
  ruleId: string;                 // e.g. "WEB_REQUEST_BLOCKING_LISTENER"
  severity: Severity;
  file: string;                   // Relative path from extension root
  line: number;                   // 1-indexed line number
  snippet: string;                // Source code excerpt (3-5 lines)
  explanation: string;            // Plain-English description
  fixRecipe: string;              // MV3 migration guidance
  metadata?: Record<string, any>; // Rule-specific structured data
}

export interface AutopsyReport {
  extensionName: string;
  extensionVersion: string;
  findings: Finding[];
  summary: {
    total: number;
    fatal: number;
    wound: number;
    scar: number;
  };
}

export interface ManifestData {
  manifestVersion: number;
  name: string;
  version: string;
  permissions: string[];
  background?: {
    scripts?: string[];
    page?: string;
    persistent?: boolean;
  };
  browserAction?: object;
  pageAction?: object;
  contentSecurityPolicy?: string | object;
  webAccessibleResources?: string[] | object[];
  contentScripts?: { js?: string[] }[];
  // ... other manifest fields as needed
}

export interface RuleContext {
  extensionRoot: string;
  manifestData: ManifestData;
  findings: Finding[];
}
```

### Rule Registry (rules/registry.ts)

The rule registry maps rule IDs to detection functions and maintains the authoritative list of all detection rules. Each rule function follows a standard signature:

```typescript
export type RuleDetector = (context: RuleContext, ast?: ESTree.Node, filePath?: string) => void;

export interface RuleDefinition {
  id: string;
  severity: Severity;
  detector: RuleDetector;
  scope: 'manifest' | 'script';  // Which pipeline stage applies this rule
}

// Registry maps rule ID → RuleDefinition
export const RULE_REGISTRY: Map<string, RuleDefinition> = new Map([
  ['MANIFEST_VERSION', { 
    id: 'MANIFEST_VERSION', 
    severity: 'fatal', 
    detector: detectManifestVersion,
    scope: 'manifest'
  }],
  ['WEB_REQUEST_BLOCKING_LISTENER', {
    id: 'WEB_REQUEST_BLOCKING_LISTENER',
    severity: 'fatal',
    detector: detectWebRequestBlocking,
    scope: 'script'
  }],
  // ... all other rules
]);
```

Rules add findings to `context.findings` during detection. The rule engine orchestrates execution: manifest rules run once after parsing manifest.json, script rules run for each parsed AST.

### AST Analysis Strategy (ast-analyzer.ts + ast-helpers.ts)

Autopsy uses **acorn** for parsing and **acorn-walk** for traversal. The key challenge is resolving member expressions like `chrome.webRequest.onBeforeSendHeaders.addListener` and extracting argument structures.

#### Member Chain Resolution

Chrome API calls follow the pattern `chrome.namespace.api.method(args)`. We resolve these chains by walking MemberExpression nodes:

```typescript
// ast-helpers.ts
export function resolveMemberChain(node: ESTree.Node): string[] | null {
  if (node.type === 'Identifier') {
    return [node.name];
  }
  if (node.type === 'MemberExpression') {
    const object = resolveMemberChain(node.object);
    if (!object) return null;
    
    if (node.property.type === 'Identifier') {
      return [...object, node.property.name];
    }
  }
  return null;
}

export function isChromeAPICall(node: ESTree.Node, namespace: string, api: string, method: string): boolean {
  if (node.type !== 'CallExpression') return false;
  const chain = resolveMemberChain(node.callee);
  if (!chain) return false;
  
  return chain.length === 4 
    && chain[0] === 'chrome'
    && chain[1] === namespace
    && chain[2] === api
    && chain[3] === method;
}
```

Example: `chrome.webRequest.onBeforeSendHeaders.addListener(callback, {urls: [...]}, ['blocking'])` resolves to `['chrome', 'webRequest', 'onBeforeSendHeaders', 'addListener']`.

#### Listener Condition Extraction (web-request-rules.ts)

For webRequest blocking listeners, we extract:
1. **Event name**: from the member chain (onBeforeSendHeaders, onBeforeRequest, etc.)
2. **URL patterns**: from the second argument's `urls` array property
3. **Resource types**: from the second argument's `types` array property (if present)
4. **ExtraInfoSpec**: from the third argument array (["blocking", "requestHeaders", ...])
5. **Callback behavior**: analyze the callback function body for `cancel: true`, `redirectUrl`, `requestHeaders` manipulation

```typescript
// Pseudo-code for callback behavior detection
function analyzeCallbackBehavior(callbackNode: ESTree.Function): CallbackBehavior {
  const behavior = { cancel: false, redirect: false, modifyHeaders: false, conditions: [] };
  
  walk.simple(callbackNode, {
    ReturnStatement(node) {
      if (node.argument && node.argument.type === 'ObjectExpression') {
        for (const prop of node.argument.properties) {
          if (prop.key.name === 'cancel') behavior.cancel = true;
          if (prop.key.name === 'redirectUrl') behavior.redirect = true;
          if (prop.key.name === 'requestHeaders') behavior.modifyHeaders = true;
        }
      }
    },
    IfStatement(node) {
      // Extract conditions: req.type === 'image', url.indexOf('tracker'), header checks
      behavior.conditions.push(extractCondition(node.test));
    }
  });
  
  return behavior;
}
```

Condition extraction looks for common patterns:
- **Type checks**: `req.type === 'image'`, `details.type == "xmlhttprequest"`
- **URL substring checks**: `url.indexOf('tracker') > -1`, `req.url.includes('analytics')`
- **Header checks**: `headers.find(h => h.name === 'Referer' && h.value.includes('gmail.com'))`

The extractor uses heuristics: for binary expressions with `===`, `==`, `indexOf`, `includes`, extract operands and classify. This is best-effort; complex conditions may be summarized as "dynamic logic detected."

### HTML Script Discovery (html-parser.ts)

When a manifest specifies `"background": { "page": "background.html" }`, we must parse the HTML file to discover `<script src="...">` tags:

```typescript
export function extractScriptSources(htmlContent: string): string[] {
  const scriptSrcRegex = /<script[^>]+src=["']([^"']+)["']/gi;
  const sources: string[] = [];
  let match: RegExpExecArray | null;
  
  while ((match = scriptSrcRegex.exec(htmlContent)) !== null) {
    sources.push(match[1]);
  }
  
  return sources;
}
```

This regex-based approach is pragmatic: we're not building a full HTML parser, just extracting script sources. Inline `<script>` tags (without `src`) are ignored because service workers cannot execute them.

### Script Discovery Flow (script-discovery.ts)

```typescript
export function discoverScripts(context: RuleContext): string[] {
  const scripts = new Set<string>();
  const { background, contentScripts } = context.manifestData;
  
  // Background scripts array
  if (background?.scripts) {
    for (const script of background.scripts) {
      scripts.add(resolvePath(context.extensionRoot, script));
    }
  }
  
  // Background page HTML
  if (background?.page) {
    const htmlPath = resolvePath(context.extensionRoot, background.page);
    const htmlContent = fs.readFileSync(htmlPath, 'utf-8');
    const sources = extractScriptSources(htmlContent);
    for (const src of sources) {
      scripts.add(resolvePath(context.extensionRoot, src));
    }
  }
  
  // Content scripts
  if (contentScripts) {
    for (const cs of contentScripts) {
      if (cs.js) {
        for (const script of cs.js) {
          scripts.add(resolvePath(context.extensionRoot, script));
        }
      }
    }
  }
  
  return Array.from(scripts);
}
```

### CLI Interface (cli.ts)

```
ghost-autopsy <extension-dir> [options]

Options:
  --json              Output JSON report to stdout (default)
  --summary           Output human-readable summary instead of JSON
  --output <file>     Write JSON report to file instead of stdout
  -h, --help          Display help

Exit codes:
  0  - Analysis completed with zero fatal findings
  1  - Invalid arguments or missing manifest.json
  2  - Analysis completed with one or more fatal findings
```

Implementation uses a minimal argument parser (no external CLI framework dependency):

```typescript
export async function main(argv: string[]): Promise<number> {
  const args = parseArgs(argv.slice(2));
  
  if (args.help || args._.length === 0) {
    console.error(USAGE);
    return 1;
  }
  
  const extensionDir = args._[0];
  
  if (!fs.existsSync(extensionDir)) {
    console.error(`Error: Directory not found: ${extensionDir}`);
    return 1;
  }
  
  const manifestPath = path.join(extensionDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.error(`Error: manifest.json not found in ${extensionDir}`);
    return 1;
  }
  
  try {
    const report = await analyzeExtension(extensionDir);
    
    if (args.output) {
      fs.writeFileSync(args.output, JSON.stringify(report, null, 2));
    } else if (args.summary) {
      console.log(formatSummary(report));
    } else {
      console.log(JSON.stringify(report, null, 2));
    }
    
    return report.summary.fatal > 0 ? 2 : 0;
  } catch (err) {
    console.error(`Error: ${err.message}`);
    return 1;
  }
}
```

### Migration Recipe Loader (rules/migration-recipes.ts)

```typescript
let migrationRules: Map<string, MigrationRule> | null = null;

export function loadMigrationRules(kirokweenRoot: string): void {
  const rulesPath = path.join(kirokweenRoot, '.kiro/steering/mv3-rules.md');
  
  try {
    const content = fs.readFileSync(rulesPath, 'utf-8');
    migrationRules = parseMigrationRules(content);
  } catch (err) {
    console.warn(`Warning: Could not load MV3 migration rules from ${rulesPath}. Using fallback recipes.`);
    migrationRules = new Map(); // Empty map triggers fallback
  }
}

export function getFixRecipe(ruleId: string): string {
  // Map internal rule IDs to migration guide sections
  const ruleToSection: Record<string, string> = {
    'MANIFEST_VERSION': 'Manifest Version',
    'BACKGROUND_SCRIPTS': 'Background Scripts → Service Workers',
    'WEB_REQUEST_BLOCKING': 'Web Request Blocking → Declarative Net Request',
    // ... mappings for all rules
  };
  
  const sectionName = ruleToSection[ruleId];
  if (!sectionName) return fallbackRecipes[ruleId] || 'No migration guidance available.';
  
  const rule = migrationRules?.get(sectionName);
  return rule ? formatRecipe(rule) : fallbackRecipes[ruleId];
}

function parseMigrationRules(markdown: string): Map<string, MigrationRule> {
  // Parse markdown: extract ## headings, MV2/MV3 snippets, Source links
  // Returns map of section name → { mv2: string, mv3: string, source?: string }
}
```

The parser extracts structured data from mv3-rules.md and formats it into actionable fix recipes. If the file is unavailable, hardcoded fallback recipes ensure the tool remains functional.

## Data Models

The core data structures are defined in `types.ts`:

### Finding

A Finding represents a single detected incompatibility:

```typescript
export interface Finding {
  ruleId: string;        // Unique identifier (e.g. "WEB_REQUEST_BLOCKING_LISTENER")
  severity: Severity;    // 'fatal' | 'wound' | 'scar'
  file: string;          // Relative path from extension root (e.g. "bg.js")
  line: number;          // 1-indexed line number where issue occurs
  snippet: string;       // 3-5 lines of source code centered on the issue
  explanation: string;   // Plain-English description of the problem
  fixRecipe: string;     // Migration guidance from mv3-rules.md
  metadata?: {           // Rule-specific structured data
    // For WEB_REQUEST_BLOCKING_LISTENER:
    eventName?: string;                  // e.g. "onBeforeSendHeaders"
    urlPatterns?: string[];              // e.g. ["*://*.google.com/*"]
    resourceTypes?: string[];            // e.g. ["image", "xmlhttprequest"]
    extraInfoSpec?: string[];            // e.g. ["blocking", "requestHeaders"]
    returnBehaviors?: string[];          // e.g. ["cancel", "modifyHeaders"]
    conditions?: string[];               // e.g. ["type === 'image'", "url includes 'tracker'"]
    classification?: string;             // e.g. "dynamic header rewrite"
    
    // For DEPRECATED_EXTENSION_API:
    apiName?: string;                    // e.g. "getBackgroundPage"
    replacement?: string;                // e.g. "chrome.runtime.sendMessage"
    occurrences?: number;                // Count of occurrences in this file
  };
}
```

### AutopsyReport

The final report structure:

```typescript
export interface AutopsyReport {
  extensionName: string;      // From manifest.json "name"
  extensionVersion: string;   // From manifest.json "version"
  findings: Finding[];        // All detected incompatibilities
  summary: {
    total: number;            // Total finding count
    fatal: number;            // Count of fatal findings
    wound: number;            // Count of wound findings
    scar: number;             // Count of scar findings
  };
}
```

### ManifestData

Parsed manifest.json structure:

```typescript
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
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Deterministic Analysis

*For any* extension directory, running the analyzer multiple times SHALL produce identical AutopsyReport objects with findings in the same order and with identical content.

**Validates: Requirements 1-11 (implicit), Testing reliability**

### Property 2: Manifest V2 Detection

*For any* extension with `"manifest_version": 2` in manifest.json, the analyzer SHALL produce a finding with ruleId "MANIFEST_VERSION" and severity "fatal".

**Validates: Requirements 1.1**

### Property 3: Background Script Configuration Detection

*For any* manifest containing `"background": { "scripts": [...] }` or `"background": { "page": "..." }`, the analyzer SHALL produce a finding with ruleId "BACKGROUND_SCRIPTS" and severity "fatal".

**Validates: Requirements 1.2**

### Property 4: Blocking Permission Detection

*For any* manifest with "webRequestBlocking" in the permissions array, the analyzer SHALL produce a finding with ruleId "WEB_REQUEST_BLOCKING" and severity "fatal".

**Validates: Requirements 1.6**

### Property 5: CSP Unsafe-Eval Detection

*For any* manifest where content_security_policy contains the substring 'unsafe-eval', the analyzer SHALL produce a finding with ruleId "CSP_UNSAFE_EVAL" and severity "fatal".

**Validates: Requirements 1.9**

### Property 6: Script Discovery Completeness

*For any* manifest with background.scripts array containing N script paths, the script discovery phase SHALL identify all N scripts for parsing.

**Validates: Requirements 2.1**

### Property 7: HTML Script Extraction

*For any* HTML file containing M `<script src="...">` tags, the HTML parser SHALL extract all M src attribute values.

**Validates: Requirements 2.3**

### Property 8: Missing Script Detection

*For any* script reference in the manifest that does not correspond to an existing file, the analyzer SHALL produce a finding with ruleId "MISSING_SCRIPT" and severity "fatal" containing the unresolvable path.

**Validates: Requirements 2.5**

### Property 9: Parse Error Reporting

*For any* JavaScript file with syntax errors, the analyzer SHALL produce a finding with ruleId "PARSE_ERROR" and severity "fatal" containing the acorn error message.

**Validates: Requirements 3.2**

### Property 10: WebRequest Blocking Listener Detection

*For any* script containing `chrome.webRequest.<event>.addListener` where the third argument array includes "blocking", the analyzer SHALL produce a finding with ruleId "WEB_REQUEST_BLOCKING_LISTENER" and severity "fatal".

**Validates: Requirements 4.1-4.4**

### Property 11: Listener Metadata Extraction

*For any* detected webRequest blocking listener, the finding's metadata SHALL include the event name, URL patterns array, and extraInfoSpec array extracted from the listener call arguments.

**Validates: Requirements 4.5-4.14**

### Property 12: Deprecated Extension API Detection

*For any* script containing `chrome.extension.<method>` where method is in {getBackgroundPage, getURL, sendMessage, onMessage, sendRequest, onRequest}, the analyzer SHALL produce a finding with ruleId "DEPRECATED_EXTENSION_API" containing the method name in metadata.

**Validates: Requirements 5.1-5.6**

### Property 13: Service Worker Incompatibility Detection

*For any* background script containing references to {window, document, localStorage, sessionStorage}, the analyzer SHALL produce a finding with the corresponding ruleId and severity "fatal".

**Validates: Requirements 6.1-6.4**

### Property 14: Report Structure Completeness

*For any* valid extension directory, the analyzer SHALL produce an AutopsyReport containing extensionName, extensionVersion, findings array, and summary object with {total, fatal, wound, scar} counts.

**Validates: Requirements 7.1-7.12**

### Property 15: Valid Finding Locations

*For any* finding in the AutopsyReport, the file path SHALL reference an existing file within the extension directory, and the line number SHALL be within the bounds of that file (1 ≤ line ≤ file line count).

**Validates: Requirements 7.7-7.8 (implicit correctness)**

### Property 16: Snippet Consistency

*For any* finding with a snippet property, the snippet SHALL contain source code extracted from the specified file at the specified line number.

**Validates: Requirements 7.9 (implicit correctness)**

### Property 17: Finding Deduplication

*For any* extension, identical incompatibilities (same ruleId at the same file:line location) SHALL produce exactly one finding, not multiple duplicate findings.

**Validates: Requirements 7.4 (implicit - findings array should not contain duplicates)**

### Property 18: Fix Recipe Presence

*For any* finding in the AutopsyReport, the fixRecipe property SHALL be a non-empty string containing migration guidance.

**Validates: Requirements 7.11, 11.2**

## Error Handling

Autopsy follows a **fail-open, continue-on-error** philosophy designed to maximize diagnostic value even when parts of the extension are malformed or inaccessible.

### Error Categories and Handling

1. **Catastrophic Errors** (exit immediately with code 1):
   - Extension directory does not exist
   - manifest.json does not exist
   - manifest.json is not valid JSON

2. **Recoverable Errors** (emit finding, continue analysis):
   - Referenced script file missing → MISSING_SCRIPT finding
   - JavaScript file has syntax errors → PARSE_ERROR finding
   - Background HTML file cannot be read → MISSING_SCRIPT finding
   - Migration rules file unavailable → warning to stderr, use fallback recipes

3. **Partial Failures** (log warning, continue):
   - HTML script extraction finds malformed tags → extract what's parseable, log warning
   - AST member chain resolution fails for complex expressions → skip that node, continue traversal
   - Snippet extraction fails (file truncated, encoding issues) → use placeholder snippet like "[source unavailable]"

### Error Context

All findings include sufficient context for debugging:
- **File path**: relative to extension root (e.g. "scripts/bg.js")
- **Line number**: 1-indexed position in the file
- **Snippet**: 3-5 lines of surrounding source code
- **Explanation**: plain-English description of what's wrong
- **Fix recipe**: actionable migration guidance

When recoverable errors occur, they are captured as findings with severity "fatal" and rule IDs like MISSING_SCRIPT or PARSE_ERROR. This ensures the report communicates all problems, not just the first failure.

### CLI Error Reporting

The CLI distinguishes error types through exit codes:
- **Exit 0**: Analysis completed, zero fatal findings
- **Exit 1**: Invalid usage or catastrophic error (can't start analysis)
- **Exit 2**: Analysis completed, one or more fatal findings detected

Error messages are written to stderr, structured output (JSON) to stdout. This allows shell pipelines to work correctly: `ghost-autopsy ext/ | jq .findings`

## Testing Strategy

Autopsy's testing strategy combines **specimen-based acceptance tests** (example-based, against known MV2 extensions) with **property-based tests** (using fast-check to verify universal correctness properties across generated inputs).

### Test Structure

```
packages/autopsy/src/__tests__/
├── specimens/
│   ├── pixelblock.test.ts           # Acceptance tests against specimens/PixelBlock
│   └── fake-request-header.test.ts  # Acceptance tests against specimens/fake-request-header
├── properties/
│   ├── determinism.test.ts          # Property 1: deterministic analysis
│   ├── manifest-detection.test.ts   # Properties 2-5: manifest rule detection
│   ├── script-discovery.test.ts     # Properties 6-8: script discovery
│   ├── parsing.test.ts              # Property 9: parse error reporting
│   ├── webRequest-detection.test.ts # Properties 10-11: webRequest listener detection
│   ├── deprecated-api.test.ts       # Property 12: deprecated API detection
│   ├── service-worker.test.ts       # Property 13: service worker incompatibilities
│   └── report-structure.test.ts     # Properties 14-18: report validity
└── unit/
    ├── ast-helpers.test.ts          # Unit tests for member chain resolution
    ├── html-parser.test.ts          # Unit tests for <script src> extraction
    └── snippet-extractor.test.ts    # Unit tests for source code snippet extraction
```

### Specimen-Based Acceptance Tests

These tests validate that Autopsy correctly analyzes the two read-only specimen extensions in `specimens/`. Each test asserts specific expected findings:

**PixelBlock specimen tests** (Requirements 10.1-10.11):
- Manifest version 2 detected
- Background scripts with persistent: true
- webRequestBlocking permission
- chrome.webRequest.onBeforeSendHeaders blocking listener in bg.js
- Listener metadata: event name, URL pattern `*://*.googleusercontent.com/proxy/*`, extraInfoSpec `["requestHeaders", "blocking"]`, cancel behavior, conditions (type === 'image', URL check, Referer header check)
- chrome.extension.getURL deprecated API in cs.js (5 occurrences)

**fake-request-header specimen tests** (Requirements 10.12-10.21):
- Manifest version 2 detected
- Background scripts: datastore.js, policy.js, events.js
- webRequestBlocking permission
- chrome.webRequest.onBeforeSendHeaders blocking listener in events.js with "dynamic header rewrite" classification
- CSP unsafe-eval in manifest
- localStorage usage in datastore.js
- chrome.extension.onMessage in events.js
- chrome.extension.sendMessage in datastore.js

Specimen tests use exact assertions:

```typescript
// pixelblock.test.ts
test('PixelBlock: detects webRequest blocking listener with correct metadata', async () => {
  const report = await analyzeExtension('../../specimens/PixelBlock');
  
  const listener = report.findings.find(f => 
    f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER' && f.file === 'bg.js'
  );
  
  expect(listener).toBeDefined();
  expect(listener.severity).toBe('fatal');
  expect(listener.metadata.eventName).toBe('onBeforeSendHeaders');
  expect(listener.metadata.urlPatterns).toContain('*://*.googleusercontent.com/proxy/*');
  expect(listener.metadata.extraInfoSpec).toContain('blocking');
  expect(listener.metadata.extraInfoSpec).toContain('requestHeaders');
  expect(listener.metadata.returnBehaviors).toContain('cancel');
  expect(listener.metadata.conditions).toEqual(
    expect.arrayContaining([
      expect.stringContaining('type === \'image\''),
      expect.stringContaining('url.indexOf(\'safe-img-pbza\')'),
      expect.stringContaining('Referer'),
    ])
  );
});
```

### Property-Based Tests with fast-check

Property-based tests generate random extension configurations and verify universal properties hold across all inputs. Each property test runs **100+ iterations** to explore the input space.

**Example: Property 1 - Deterministic Analysis**

```typescript
// properties/determinism.test.ts
import fc from 'fast-check';

/**
 * Feature: autopsy, Property 1: Deterministic Analysis
 * For any extension directory, running the analyzer multiple times SHALL produce
 * identical AutopsyReport objects with findings in the same order and with identical content.
 */
test('Property 1: analysis is deterministic', async () => {
  await fc.assert(
    fc.asyncProperty(
      arbitraryExtension(), // Generates random extension structure
      async (extensionConfig) => {
        const tempDir = await createTempExtension(extensionConfig);
        
        const report1 = await analyzeExtension(tempDir);
        const report2 = await analyzeExtension(tempDir);
        const report3 = await analyzeExtension(tempDir);
        
        expect(report1).toEqual(report2);
        expect(report2).toEqual(report3);
        
        await fs.rm(tempDir, { recursive: true });
      }
    ),
    { numRuns: 100 }
  );
});
```

**Example: Property 15 - Valid Finding Locations**

```typescript
// properties/report-structure.test.ts

/**
 * Feature: autopsy, Property 15: Valid Finding Locations
 * For any finding, the file path SHALL reference an existing file and the line number
 * SHALL be within the bounds of that file.
 */
test('Property 15: all findings reference valid file locations', async () => {
  await fc.assert(
    fc.asyncProperty(
      arbitraryExtension(),
      async (extensionConfig) => {
        const tempDir = await createTempExtension(extensionConfig);
        const report = await analyzeExtension(tempDir);
        
        for (const finding of report.findings) {
          const filePath = path.join(tempDir, finding.file);
          expect(fs.existsSync(filePath)).toBe(true);
          
          const content = await fs.readFile(filePath, 'utf-8');
          const lineCount = content.split('\n').length;
          expect(finding.line).toBeGreaterThanOrEqual(1);
          expect(finding.line).toBeLessThanOrEqual(lineCount);
        }
        
        await fs.rm(tempDir, { recursive: true });
      }
    ),
    { numRuns: 100 }
  );
});
```

### Arbitraries for fast-check

Property tests require custom generators for extension structures:

```typescript
// properties/arbitraries.ts
function arbitraryExtension(): fc.Arbitrary<ExtensionConfig> {
  return fc.record({
    name: fc.string(),
    version: fc.tuple(fc.nat(10), fc.nat(10), fc.nat(10)).map(([a, b, c]) => `${a}.${b}.${c}`),
    manifestVersion: fc.constantFrom(2, 3),
    permissions: fc.array(fc.oneof(
      fc.constant('webRequest'),
      fc.constant('webRequestBlocking'),
      fc.constant('storage'),
      fc.webUrl(), // Host permissions
    )),
    background: fc.option(fc.record({
      scripts: fc.option(fc.array(fc.string().map(s => `${s}.js`))),
      page: fc.option(fc.constant('background.html')),
      persistent: fc.option(fc.boolean()),
    })),
    browserAction: fc.option(fc.constant({})),
    pageAction: fc.option(fc.constant({})),
    contentSecurityPolicy: fc.option(fc.oneof(
      fc.constant("script-src 'self';"),
      fc.constant("script-src 'self' 'unsafe-eval';"),
    )),
    backgroundScriptContent: fc.array(
      fc.oneof(
        fc.constant('chrome.extension.getBackgroundPage();'),
        fc.constant('chrome.webRequest.onBeforeRequest.addListener(() => {}, {urls: ["<all_urls>"]}, ["blocking"]);'),
        fc.constant('localStorage.setItem("key", "value");'),
        fc.string(), // Generic valid JS
      )
    ),
  });
}
```

### Unit Tests

Unit tests validate individual utility functions in isolation:

```typescript
// unit/ast-helpers.test.ts
describe('resolveMemberChain', () => {
  test('resolves chrome.extension.getURL', () => {
    const ast = acorn.parse('chrome.extension.getURL("icon.png")', { ecmaVersion: 2020 });
    const callExpr = findFirstCallExpression(ast);
    const chain = resolveMemberChain(callExpr.callee);
    expect(chain).toEqual(['chrome', 'extension', 'getURL']);
  });
  
  test('returns null for non-member expressions', () => {
    const ast = acorn.parse('someFunction()', { ecmaVersion: 2020 });
    const callExpr = findFirstCallExpression(ast);
    const chain = resolveMemberChain(callExpr.callee);
    expect(chain).toBeNull();
  });
});
```

### Test Execution

All tests run with **vitest**:

```bash
# Run all tests
npm test

# Run only specimen tests (fast feedback)
npm test specimens

# Run only property tests (exhaustive)
npm test properties

# Run with coverage
npm test -- --coverage
```

### Test Configuration

**Property Test Parameters:**
- **numRuns**: 100 iterations per property (minimum for good coverage)
- **timeout**: 30 seconds per property test (allows for temp directory I/O)

**Coverage Goals:**
- **Statement coverage**: 90%+ (all code paths exercised)
- **Branch coverage**: 85%+ (all conditional branches tested)
- **Function coverage**: 95%+ (all exported functions tested)

