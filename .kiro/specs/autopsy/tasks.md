# Implementation Plan: Autopsy

## Overview

This plan breaks down the autopsy static analyzer implementation into discrete, dependency-ordered tasks. The analyzer follows a pipeline architecture: manifest parsing → script discovery → AST analysis → rule engine → report generation. Each task builds incrementally, with tests integrated alongside implementation to validate correctness properties early.

## Tasks

- [x] 1. Set up project structure and core types
  - Create packages/autopsy directory with package.json, tsconfig.json, and src/ folder
  - Install dependencies: acorn, acorn-walk, vitest, fast-check
  - Define TypeScript types in src/types.ts: Severity, Finding, AutopsyReport, ManifestData, RuleContext, RuleDetector, RuleDefinition
  - Configure ESM module resolution and strict mode in tsconfig.json
  - Set up vitest configuration with test directories
  - _Requirements: 7.1-7.11, 9.4_

- [x] 2. Implement utility functions
  - [x] 2.1 Implement AST helper utilities in src/utils/ast-helpers.ts
    - Write resolveMemberChain function to extract member expression chains (chrome.foo.bar)
    - Write isChromeAPICall function to match specific Chrome API patterns
    - Write unit tests for member chain resolution with various expression types
    - _Requirements: 4.1-4.4, 5.1-5.6_

  - [x] 2.2 Implement HTML parser in src/utils/html-parser.ts
    - Write extractScriptSources function to extract <script src="..."> from HTML strings
    - Use regex pattern to match script tags and capture src attributes
    - Write unit tests for HTML script extraction with various HTML structures
    - _Requirements: 2.2-2.3_

  - [x] 2.3 Implement snippet extractor in src/utils/snippet-extractor.ts
    - Write extractSnippet function to read file and extract N lines around target line
    - Handle edge cases: file start, file end, missing files
    - Write unit tests for snippet extraction with various line ranges
    - _Requirements: 7.9_

  - [x] 2.4 Implement path resolver in src/utils/path-resolver.ts
    - Write resolvePath function to resolve relative paths within extension directory
    - Handle both relative and absolute paths correctly
    - Write unit tests for path resolution with various input patterns
    - _Requirements: 2.4_

- [x] 3. Implement manifest parser pipeline stage
  - [x] 3.1 Create manifest parser in src/pipeline/manifest-parser.ts
    - Write parseManifest function that reads and parses manifest.json
    - Extract all ManifestData fields: manifestVersion, name, version, permissions, background, browserAction, pageAction, CSP, etc.
    - Handle JSON parse errors gracefully
    - Validate manifest structure and emit error for missing required fields
    - Write unit tests for manifest parsing with valid and invalid manifests
    - _Requirements: 1.1, 7.2-7.3_

  - [x] 3.2 Implement manifest-level detection rules in src/rules/manifest-rules.ts
    - Write detectManifestVersion rule (checks manifest_version === 2)
    - Write detectBackgroundScripts rule (checks background.scripts or background.page)
    - Write detectBackgroundPersistent rule (checks background.persistent)
    - Write detectBrowserAction rule (checks browser_action field)
    - Write detectPageAction rule (checks page_action field)
    - Write detectWebRequestBlocking rule (checks webRequestBlocking permission)
    - Write detectHostPermissions rule (checks host patterns in permissions)
    - Write detectCSPStringFormat rule (checks if CSP is string not object)
    - Write detectCSPUnsafeEval rule (checks for unsafe-eval in CSP)
    - Write detectWebAccessibleResourcesArray rule (checks if array format)
    - Each rule adds findings to context.findings with proper severity
    - Write unit tests for each manifest rule with positive and negative cases
    - _Requirements: 1.1-1.10_

- [x] 4. Implement script discovery pipeline stage
  - [x] 4.1 Create script discovery in src/pipeline/script-discovery.ts
    - Write discoverScripts function that extracts all JS file paths from manifest
    - Collect scripts from background.scripts array
    - Collect scripts from background.page HTML file (parse with extractScriptSources)
    - Collect scripts from contentScripts[].js arrays
    - Return deduplicated array of absolute file paths
    - Emit MISSING_SCRIPT finding when referenced file doesn't exist
    - Write unit tests for script discovery with various manifest configurations
    - _Requirements: 2.1-2.5_

- [x] 5. Implement AST analysis pipeline stage
  - [x] 5.1 Create AST analyzer in src/pipeline/ast-analyzer.ts
    - Write parseScript function that uses acorn to parse JavaScript files
    - Configure acorn with ecmaVersion: 2020, sourceType: 'script'
    - Return AST on success
    - Emit PARSE_ERROR finding when syntax errors occur, include acorn error message
    - Write unit tests for AST parsing with valid and invalid JavaScript
    - _Requirements: 3.1-3.4_

- [x] 6. Implement webRequest detection rules
  - [x] 6.1 Create webRequest rules in src/rules/web-request-rules.ts
    - Write detectWebRequestBlocking rule that walks AST with acorn-walk
    - Detect CallExpression nodes matching chrome.webRequest.<event>.addListener pattern
    - Check for events: onBeforeRequest, onBeforeSendHeaders, onHeadersReceived, onAuthRequired
    - Extract third argument array and check for "blocking" string
    - Extract event name from member chain
    - Extract URL patterns from second argument's urls property
    - Extract resource types from second argument's types property (if present)
    - Extract extraInfoSpec array from third argument
    - Analyze callback function body to detect return behaviors: cancel, redirectUrl, requestHeaders
    - Extract conditional guards from callback: type checks, URL substring checks, header checks
    - Classify findings as "dynamic header rewrite" when requestHeaders modification detected
    - Store all metadata in finding.metadata object
    - Write unit tests for webRequest listener detection with various listener patterns
    - _Requirements: 4.1-4.15_

- [x] 7. Implement deprecated API detection rules
  - [x] 7.1 Create deprecated API rules in src/rules/deprecated-api-rules.ts
    - Write detectDeprecatedExtensionAPI rule that walks AST
    - Detect CallExpression and MemberExpression nodes matching chrome.extension.<method> pattern
    - Check for methods: getBackgroundPage, getURL, sendMessage, onMessage, sendRequest, onRequest
    - Store API name in finding.metadata.apiName
    - Count occurrences per file and store in finding.metadata.occurrences
    - Write detectChromeTabsExecuteScript rule (wound severity)
    - Write detectChromeTabsInsertCSS rule (wound severity)
    - Write detectExecuteScriptCodeString rule (checks for code property in executeScript argument, fatal severity)
    - Write detectInsertCSSCodeString rule (checks for code property in insertCSS argument, fatal severity)
    - Write detectChromeBrowserAction rule (wound severity)
    - Write detectChromePageAction rule (wound severity)
    - Write unit tests for each deprecated API rule with positive and negative cases
    - _Requirements: 5.1-5.13_

- [x] 8. Implement service worker incompatibility rules
  - [x] 8.1 Create service worker rules in src/rules/service-worker-rules.ts
    - Write detectWindowUsage rule (checks for window identifier references)
    - Write detectDocumentUsage rule (checks for document identifier references)
    - Write detectLocalStorage rule (checks for localStorage references)
    - Write detectSessionStorage rule (checks for sessionStorage references)
    - Write detectXMLHttpRequest rule (checks for XMLHttpRequest usage, wound severity)
    - Write detectEvalUsage rule (checks for eval( call expressions)
    - Write detectNewFunctionUsage rule (checks for new Function( expressions)
    - Each rule walks AST with acorn-walk and emits findings for background scripts only
    - Write unit tests for each service worker rule with positive and negative cases
    - _Requirements: 6.1-6.7_

- [x] 9. Implement migration recipe loader
  - [x] 9.1 Create migration recipes module in src/rules/migration-recipes.ts
    - Write loadMigrationRules function to read .kiro/steering/mv3-rules.md
    - Parse markdown to extract rule sections with MV2/MV3 snippets and Source URLs
    - Build map of section name → MigrationRule { mv2, mv3, source }
    - Implement fallback recipes as hardcoded strings for each rule ID
    - Write getFixRecipe function that maps rule ID to section name and looks up recipe
    - Format recipes with MV2/MV3 comparison and official documentation link
    - Emit warning to stderr when mv3-rules.md cannot be loaded
    - Write unit tests for recipe loading and lookup
    - _Requirements: 11.1-11.4_

- [x] 10. Implement rule registry and engine
  - [x] 10.1 Create rule registry in src/rules/registry.ts
    - Define RULE_REGISTRY Map containing all rule definitions
    - Each entry maps rule ID → RuleDefinition { id, severity, detector, scope }
    - Include all manifest rules and script rules from previous tasks
    - Export rule lookup functions
    - Write unit tests for registry structure validation
    - _Requirements: 7.5-7.6_

  - [x] 10.2 Create rule engine in src/pipeline/rule-engine.ts
    - Write applyManifestRules function that runs all scope='manifest' rules against context
    - Write applyScriptRules function that runs all scope='script' rules against AST and file path
    - Orchestrate rule execution: iterate over registry, invoke detectors
    - Findings are accumulated in context.findings array
    - Write unit tests for rule engine orchestration
    - _Requirements: 4.1-6.7 (orchestration)_

- [x] 11. Implement report generator pipeline stage
  - [x] 11.1 Create report generator in src/pipeline/report-generator.ts
    - Write generateReport function that takes RuleContext and produces AutopsyReport
    - Calculate summary counts: total, fatal, wound, scar
    - Sort findings by file path, then by line number
    - Deduplicate identical findings (same ruleId at same file:line)
    - Load fix recipes for each finding via getFixRecipe
    - Extract snippet for each finding via extractSnippet
    - Populate extensionName and extensionVersion from manifestData
    - Write formatSummary function for human-readable output
    - Write unit tests for report generation with various finding sets
    - _Requirements: 7.1-7.12_

- [x] 12. Implement main analyzer function
  - [x] 12.1 Create library entry point in src/index.ts
    - Write analyzeExtension function that accepts extensionRoot path string
    - Orchestrate pipeline stages: parseManifest → discoverScripts → parseScript (for each) → applyRules → generateReport
    - Initialize RuleContext with extensionRoot, manifestData, empty findings array
    - Apply manifest rules after parsing manifest
    - For each discovered script: parse AST, apply script rules
    - Generate final report
    - Handle errors: reject promise for catastrophic errors (missing manifest), emit findings for recoverable errors
    - Export all public types: AutopsyReport, Finding, Severity, ManifestData
    - Write integration tests that run full analysis on simple test extensions
    - _Requirements: 9.1-9.4_

- [ ] 13. Implement CLI
  - [~] 13.1 Create CLI entry point in src/cli.ts
    - Write parseArgs function for argument parsing (no external CLI framework)
    - Accept positional argument for extension directory path
    - Accept --json flag (default behavior)
    - Accept --summary flag for human-readable output
    - Accept --output <file> flag to write to file instead of stdout
    - Accept --help flag to display usage
    - Validate arguments: check directory exists, check manifest.json exists
    - Call analyzeExtension and handle promise resolution/rejection
    - Write JSON to stdout or file based on flags
    - Write summary to stdout if --summary flag provided
    - Exit with code 0 for zero fatal findings, 2 for one or more fatal findings, 1 for invalid arguments
    - Add CLI shebang and bin entry in package.json
    - Write CLI integration tests using child_process to spawn CLI
    - _Requirements: 8.1-8.9_

- [ ] 14. Implement specimen-based acceptance tests
  - [~] 14.1 Create PixelBlock specimen tests in src/__tests__/specimens/pixelblock.test.ts
    - Test analyzeExtension against specimens/PixelBlock
    - Assert MANIFEST_VERSION finding present
    - Assert BACKGROUND_SCRIPTS finding present
    - Assert BACKGROUND_PERSISTENT finding present
    - Assert WEB_REQUEST_BLOCKING permission finding present
    - Assert WEB_REQUEST_BLOCKING_LISTENER finding in bg.js with event onBeforeSendHeaders
    - Assert listener metadata includes URL filter *://*.googleusercontent.com/proxy/*
    - Assert listener metadata includes extraInfoSpec ["requestHeaders", "blocking"]
    - Assert listener metadata includes cancel behavior
    - Assert listener metadata includes conditions for type=image, URL substring, Referer header
    - Assert DEPRECATED_EXTENSION_API finding in cs.js for getURL with 5 occurrences
    - _Requirements: 10.1-10.11_

  - [~] 14.2 Create fake-request-header specimen tests in src/__tests__/specimens/fake-request-header.test.ts
    - Test analyzeExtension against specimens/fake-request-header
    - Assert MANIFEST_VERSION finding present
    - Assert BACKGROUND_SCRIPTS finding present with scripts datastore.js, policy.js, events.js
    - Assert WEB_REQUEST_BLOCKING permission finding present
    - Assert WEB_REQUEST_BLOCKING_LISTENER finding in events.js for onBeforeSendHeaders
    - Assert listener classified as "dynamic header rewrite" in metadata
    - Assert CSP_UNSAFE_EVAL finding in manifest.json
    - Assert BACKGROUND_DOM_STORAGE finding in datastore.js for localStorage
    - Assert DEPRECATED_EXTENSION_API finding in events.js for onMessage
    - Assert DEPRECATED_EXTENSION_API finding in datastore.js for sendMessage
    - _Requirements: 10.12-10.21_

- [ ] 15. Implement property-based tests
  - [~] 15.1 Create fast-check arbitraries in src/__tests__/properties/arbitraries.ts
    - Write arbitraryExtension generator for random extension configurations
    - Generate random manifest structures with valid and invalid fields
    - Generate random JavaScript code snippets with Chrome API calls
    - Write createTempExtension helper to materialize extension on filesystem
    - _Requirements: Testing infrastructure_

  - [~] 15.2 Create determinism property test in src/__tests__/properties/determinism.test.ts
    - Write Property 1 test: analysis is deterministic
    - Generate random extensions with fast-check
    - Run analyzeExtension 3 times on same extension
    - Assert all three reports are deeply equal
    - Run 100 iterations
    - _Requirements: Property 1_

  - [~] 15.3 Create manifest detection property tests in src/__tests__/properties/manifest-detection.test.ts
    - Write Property 2 test: manifest version 2 always detected
    - Write Property 3 test: background script configuration always detected
    - Write Property 4 test: webRequestBlocking permission always detected
    - Write Property 5 test: CSP unsafe-eval always detected
    - Each test generates random extensions with specific manifest patterns
    - Run 100 iterations per property
    - _Requirements: Properties 2-5_

  - [~] 15.4 Create script discovery property tests in src/__tests__/properties/script-discovery.test.ts
    - Write Property 6 test: all background.scripts discovered
    - Write Property 7 test: all HTML script sources extracted
    - Write Property 8 test: missing scripts generate findings
    - Run 100 iterations per property
    - _Requirements: Properties 6-8_

  - [~] 15.5 Create report structure property tests in src/__tests__/properties/report-structure.test.ts
    - Write Property 14 test: report always has required fields
    - Write Property 15 test: all findings reference valid file locations
    - Write Property 16 test: snippets match source code
    - Write Property 17 test: findings are deduplicated
    - Write Property 18 test: all findings have non-empty fix recipes
    - Run 100 iterations per property
    - _Requirements: Properties 14-18_

- [ ] 16. Final integration and documentation
  - [~] 16.1 Add package scripts and documentation
    - Add npm scripts: test, test:watch, test:coverage, build, lint
    - Create README.md with installation instructions, usage examples, API documentation
    - Add JSDoc comments to all exported functions
    - Create examples directory with sample usage scripts
    - _Requirements: 9.1-9.4 (documentation)_

  - [~] 16.2 Run full test suite and verify coverage
    - Execute npm test to run all unit, integration, specimen, and property tests
    - Verify statement coverage ≥ 90%
    - Verify branch coverage ≥ 85%
    - Verify function coverage ≥ 95%
    - Fix any failing tests
    - Ensure all tests pass, ask the user if questions arise
    - _Requirements: All testing requirements_

## Notes

- All tasks are ordered by dependency: utilities → manifest → scripts → AST → rules → report → CLI → tests
- Tests are integrated alongside each implementation task to validate correctness early
- Property-based tests run 100 iterations per property to explore the input space thoroughly
- Specimen tests provide concrete validation against real MV2 extensions
- Each task references specific requirements for traceability
- The final checkpoint ensures all tests pass before considering the implementation complete

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["4.1"] },
    { "id": 5, "tasks": ["5.1"] },
    { "id": 6, "tasks": ["6.1", "7.1", "8.1"] },
    { "id": 7, "tasks": ["9.1"] },
    { "id": 8, "tasks": ["10.1"] },
    { "id": 9, "tasks": ["10.2"] },
    { "id": 10, "tasks": ["11.1"] },
    { "id": 11, "tasks": ["12.1"] },
    { "id": 12, "tasks": ["13.1"] },
    { "id": 13, "tasks": ["14.1", "14.2"] },
    { "id": 14, "tasks": ["15.1"] },
    { "id": 15, "tasks": ["15.2", "15.3", "15.4", "15.5"] },
    { "id": 16, "tasks": ["16.1"] },
    { "id": 17, "tasks": ["16.2"] }
  ]
}
```
