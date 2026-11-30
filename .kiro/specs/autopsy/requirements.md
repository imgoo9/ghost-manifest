# Requirements Document

## Introduction

The Autopsy static analyzer is a Node.js/TypeScript library and CLI tool that analyzes unpacked Manifest V2 Chrome extensions and produces a structured report identifying every incompatibility that prevents the extension from running in modern Chrome. Each finding includes severity classification, source location, code snippet, explanation, and an MV3 migration recipe based on official Chrome migration rules.

The tool enables developers to quickly understand why their MV2 extension was disabled and provides actionable guidance for porting to MV3. It serves as the diagnostic foundation for the Ghost Manifest resurrection workflow.

## Glossary

- **Autopsy_Analyzer**: The static analysis engine that parses extension files and detects MV2 incompatibilities
- **Extension_Folder**: An unpacked Chrome extension directory containing manifest.json and associated JavaScript files
- **Autopsy_Report**: The structured output containing all detected incompatibilities
- **Finding**: A single detected incompatibility with rule ID, severity, location, snippet, explanation, and fix recipe
- **Manifest_Parser**: Component that reads and validates manifest.json structure
- **Script_Parser**: Component that uses acorn to parse JavaScript files into ASTs
- **CLI**: Command-line interface for running autopsy analysis
- **Severity**: Classification of finding impact: fatal (blocks execution), wound (degrades functionality), or scar (deprecated but still works)
- **MV3_Migration_Rules**: The authoritative rule set from .kiro/steering/mv3-rules.md

## Requirements

### Requirement 1: Manifest Analysis

**User Story:** As an extension developer, I want the analyzer to detect manifest-level incompatibilities, so that I understand structural changes required for MV3.

#### Acceptance Criteria

1. WHEN a manifest.json with `"manifest_version": 2` is provided, THE Autopsy_Analyzer SHALL report finding "MANIFEST_VERSION" with severity fatal
2. WHEN a manifest contains `"background": { "scripts": [...] }` or `"background": { "page": "..." }`, THE Autopsy_Analyzer SHALL report finding "BACKGROUND_SCRIPTS" with severity fatal
3. WHEN a manifest contains `"background": { "persistent": true }` or `"background": { "persistent": false }`, THE Autopsy_Analyzer SHALL report finding "BACKGROUND_PERSISTENT" with severity fatal
4. WHEN a manifest contains `"browser_action"`, THE Autopsy_Analyzer SHALL report finding "BROWSER_ACTION" with severity fatal
5. WHEN a manifest contains `"page_action"`, THE Autopsy_Analyzer SHALL report finding "PAGE_ACTION" with severity fatal
6. WHEN a manifest contains `"webRequestBlocking"` in permissions array, THE Autopsy_Analyzer SHALL report finding "WEB_REQUEST_BLOCKING" with severity fatal
7. WHEN a manifest contains host permission patterns in the `"permissions"` array, THE Autopsy_Analyzer SHALL report finding "HOST_PERMISSIONS_IN_PERMISSIONS" with severity wound
8. WHEN a manifest contains `"content_security_policy"` as a string value, THE Autopsy_Analyzer SHALL report finding "CSP_STRING_FORMAT" with severity wound
9. WHEN a manifest CSP string contains `'unsafe-eval'`, THE Autopsy_Analyzer SHALL report finding "CSP_UNSAFE_EVAL" with severity fatal
10. WHEN a manifest contains `"web_accessible_resources"` as an array of strings, THE Autopsy_Analyzer SHALL report finding "WEB_ACCESSIBLE_RESOURCES_ARRAY" with severity wound

### Requirement 2: Background Script Discovery

**User Story:** As an extension developer, I want the analyzer to find all background scripts including those referenced from background pages, so that every script is analyzed for incompatibilities.

#### Acceptance Criteria

1. WHEN a manifest specifies `"background": { "scripts": ["a.js", "b.js"] }`, THE Autopsy_Analyzer SHALL parse both a.js and b.js
2. WHEN a manifest specifies `"background": { "page": "background.html" }`, THE Autopsy_Analyzer SHALL parse background.html as HTML
3. WHEN a background HTML file contains `<script src="file.js">` tags, THE Autopsy_Analyzer SHALL extract each src path and parse the referenced JavaScript file
4. WHEN a referenced script path is relative, THE Autopsy_Analyzer SHALL resolve it relative to the Extension_Folder root
5. WHEN a script file cannot be read, THE Autopsy_Analyzer SHALL report finding "MISSING_SCRIPT" with severity fatal and the unresolvable path

### Requirement 3: JavaScript Parsing

**User Story:** As an extension developer, I want all JavaScript files parsed into ASTs using acorn, so that code-level incompatibilities can be detected accurately.

#### Acceptance Criteria

1. THE Autopsy_Analyzer SHALL parse JavaScript files using the acorn library
2. WHEN a JavaScript file contains syntax errors, THE Autopsy_Analyzer SHALL report finding "PARSE_ERROR" with severity fatal and the acorn error message
3. THE Autopsy_Analyzer SHALL parse background scripts, content scripts, popup scripts, and options page scripts referenced in the manifest
4. FOR ALL successfully parsed JavaScript files, THE Script_Parser SHALL produce an AST available for pattern detection

### Requirement 4: Web Request Blocking Detection

**User Story:** As an extension developer, I want detailed detection of webRequest blocking patterns, so that I understand what network interception logic must migrate to declarativeNetRequest.

#### Acceptance Criteria

1. WHEN a script calls `chrome.webRequest.onBeforeRequest.addListener` with a third argument containing `"blocking"`, THE Autopsy_Analyzer SHALL report finding "WEB_REQUEST_BLOCKING_LISTENER" with severity fatal
2. WHEN a script calls `chrome.webRequest.onBeforeSendHeaders.addListener` with a third argument containing `"blocking"`, THE Autopsy_Analyzer SHALL report finding "WEB_REQUEST_BLOCKING_LISTENER" with severity fatal
3. WHEN a script calls `chrome.webRequest.onHeadersReceived.addListener` with a third argument containing `"blocking"`, THE Autopsy_Analyzer SHALL report finding "WEB_REQUEST_BLOCKING_LISTENER" with severity fatal
4. WHEN a script calls `chrome.webRequest.onAuthRequired.addListener` with a third argument containing `"blocking"`, THE Autopsy_Analyzer SHALL report finding "WEB_REQUEST_BLOCKING_LISTENER" with severity fatal
5. FOR ALL webRequest blocking listeners detected, THE Autopsy_Analyzer SHALL record the event name in the finding metadata
6. FOR ALL webRequest blocking listeners detected, THE Autopsy_Analyzer SHALL extract the URL filter patterns from the second argument urls property
7. FOR ALL webRequest blocking listeners detected, THE Autopsy_Analyzer SHALL extract resource type filters from the second argument when present
8. FOR ALL webRequest blocking listeners detected, THE Autopsy_Analyzer SHALL extract the extraInfoSpec array from the third argument
9. FOR ALL webRequest blocking listener callbacks, THE Autopsy_Analyzer SHALL detect literal return statements containing `cancel: true`
10. FOR ALL webRequest blocking listener callbacks, THE Autopsy_Analyzer SHALL detect assignments of `cancel: true` to the object being returned
11. FOR ALL webRequest blocking listener callbacks, THE Autopsy_Analyzer SHALL detect literal return statements containing `redirectUrl`
12. FOR ALL webRequest blocking listener callbacks, THE Autopsy_Analyzer SHALL detect return statements containing `requestHeaders` property
13. FOR ALL webRequest blocking listener callbacks, THE Autopsy_Analyzer SHALL detect conditional guards including type checks, URL substring checks, and header value checks
14. FOR ALL webRequest blocking findings, THE Autopsy_Report SHALL include the event name, URL patterns, resource types, extraInfoSpec, return behaviors, and detected conditions in the finding metadata
15. WHEN a webRequest listener callback modifies and returns requestHeaders dynamically, THE Autopsy_Analyzer SHALL classify the finding as "dynamic header rewrite" in the metadata

### Requirement 5: Deprecated API Detection

**User Story:** As an extension developer, I want detection of removed Chrome APIs, so that I can replace them with MV3 alternatives.

#### Acceptance Criteria

1. WHEN a script contains `chrome.extension.getBackgroundPage`, THE Autopsy_Analyzer SHALL report finding "DEPRECATED_EXTENSION_API" with API name "getBackgroundPage" and severity fatal
2. WHEN a script contains `chrome.extension.getURL`, THE Autopsy_Analyzer SHALL report finding "DEPRECATED_EXTENSION_API" with API name "getURL" and severity fatal
3. WHEN a script contains `chrome.extension.sendMessage`, THE Autopsy_Analyzer SHALL report finding "DEPRECATED_EXTENSION_API" with API name "sendMessage" and severity fatal
4. WHEN a script contains `chrome.extension.onMessage`, THE Autopsy_Analyzer SHALL report finding "DEPRECATED_EXTENSION_API" with API name "onMessage" and severity fatal
5. WHEN a script contains `chrome.extension.sendRequest`, THE Autopsy_Analyzer SHALL report finding "DEPRECATED_EXTENSION_API" with API name "sendRequest" and severity fatal
6. WHEN a script contains `chrome.extension.onRequest`, THE Autopsy_Analyzer SHALL report finding "DEPRECATED_EXTENSION_API" with API name "onRequest" and severity fatal
7. FOR ALL DEPRECATED_EXTENSION_API findings, THE fix recipe SHALL recommend replacing with the corresponding chrome.runtime.* API
8. WHEN a script contains `chrome.tabs.executeScript`, THE Autopsy_Analyzer SHALL report finding "CHROME_TABS_EXECUTE_SCRIPT" with severity wound
9. WHEN a script contains `chrome.tabs.insertCSS`, THE Autopsy_Analyzer SHALL report finding "CHROME_TABS_INSERT_CSS" with severity wound
10. WHEN `chrome.tabs.executeScript` is called with an argument containing property `code`, THE Autopsy_Analyzer SHALL report finding "EXECUTE_SCRIPT_CODE_STRING" with severity fatal
11. WHEN `chrome.tabs.insertCSS` is called with an argument containing property `code`, THE Autopsy_Analyzer SHALL report finding "INSERT_CSS_CODE_STRING" with severity fatal
12. WHEN a script contains `chrome.browserAction`, THE Autopsy_Analyzer SHALL report finding "CHROME_BROWSER_ACTION_API" with severity wound
13. WHEN a script contains `chrome.pageAction`, THE Autopsy_Analyzer SHALL report finding "CHROME_PAGE_ACTION_API" with severity wound

### Requirement 6: Service Worker Incompatibility Detection

**User Story:** As an extension developer, I want detection of DOM and persistent-state APIs used in background scripts, so that I know what code will fail when migrated to service workers.

#### Acceptance Criteria

1. WHEN a background script references `window`, THE Autopsy_Analyzer SHALL report finding "BACKGROUND_WINDOW_USAGE" with severity fatal
2. WHEN a background script references `document`, THE Autopsy_Analyzer SHALL report finding "BACKGROUND_DOCUMENT_USAGE" with severity fatal
3. WHEN a background script references `localStorage`, THE Autopsy_Analyzer SHALL report finding "BACKGROUND_DOM_STORAGE" with API name "localStorage" and severity fatal
4. WHEN a background script references `sessionStorage`, THE Autopsy_Analyzer SHALL report finding "BACKGROUND_DOM_STORAGE" with API name "sessionStorage" and severity fatal
5. WHEN a background script uses `XMLHttpRequest`, THE Autopsy_Analyzer SHALL report finding "BACKGROUND_XMLHTTPREQUEST_USAGE" with severity wound
6. WHEN a background script contains `eval(`, THE Autopsy_Analyzer SHALL report finding "EVAL_USAGE" with severity fatal
7. WHEN a background script contains `new Function(`, THE Autopsy_Analyzer SHALL report finding "NEW_FUNCTION_USAGE" with severity fatal

### Requirement 7: Output Format

**User Story:** As an extension developer, I want a structured JSON report and a human-readable summary, so that I can process findings programmatically or read them directly.

#### Acceptance Criteria

1. THE Autopsy_Analyzer SHALL output an Autopsy_Report in JSON format
2. THE Autopsy_Report JSON SHALL contain property `extensionName` with the name from manifest.json
3. THE Autopsy_Report JSON SHALL contain property `extensionVersion` with the version from manifest.json
4. THE Autopsy_Report JSON SHALL contain property `findings` as an array of Finding objects
5. FOR ALL Finding objects, THE Autopsy_Report SHALL include property `ruleId` with the unique finding identifier
6. FOR ALL Finding objects, THE Autopsy_Report SHALL include property `severity` with value "fatal", "wound", or "scar"
7. FOR ALL Finding objects, THE Autopsy_Report SHALL include property `file` with the relative file path from Extension_Folder root
8. FOR ALL Finding objects, THE Autopsy_Report SHALL include property `line` with the 1-indexed line number where the issue occurs
9. FOR ALL Finding objects, THE Autopsy_Report SHALL include property `snippet` with the relevant source code excerpt
10. FOR ALL Finding objects, THE Autopsy_Report SHALL include property `explanation` with a plain-English description of the incompatibility
11. FOR ALL Finding objects, THE Autopsy_Report SHALL include property `fixRecipe` with the MV3 migration guidance from MV3_Migration_Rules
12. THE Autopsy_Analyzer SHALL output a human-readable summary containing the extension name, total finding count, and count by severity

### Requirement 8: CLI Interface

**User Story:** As an extension developer, I want to run autopsy from the command line, so that I can integrate it into scripts and workflows.

#### Acceptance Criteria

1. THE CLI SHALL accept a positional argument specifying the Extension_Folder path
2. WHEN no arguments are provided, THE CLI SHALL display usage instructions and exit with code 1
3. WHEN the Extension_Folder path does not exist, THE CLI SHALL display an error message and exit with code 1
4. WHEN the Extension_Folder does not contain manifest.json, THE CLI SHALL display an error message and exit with code 1
5. WHEN analysis completes successfully, THE CLI SHALL write the JSON report to stdout
6. WHEN the `--summary` flag is provided, THE CLI SHALL write only the human-readable summary to stdout
7. WHEN the `--output <file>` option is provided, THE CLI SHALL write the JSON report to the specified file path
8. WHEN analysis completes with zero fatal findings, THE CLI SHALL exit with code 0
9. WHEN analysis completes with one or more fatal findings, THE CLI SHALL exit with code 2

### Requirement 9: Library Interface

**User Story:** As a tool developer, I want to use autopsy as a library in other Node.js programs, so that I can build integrated workflows.

#### Acceptance Criteria

1. THE Autopsy_Analyzer SHALL export a function `analyzeExtension` that accepts an Extension_Folder path string
2. WHEN `analyzeExtension` is called with a valid Extension_Folder, THE function SHALL return a Promise that resolves to an Autopsy_Report object
3. WHEN `analyzeExtension` is called with an invalid Extension_Folder, THE function SHALL return a Promise that rejects with a descriptive error
4. THE Autopsy_Analyzer SHALL export TypeScript type definitions for Autopsy_Report, Finding, and all nested structures

### Requirement 10: Specimen-Based Acceptance Tests

**User Story:** As a tool developer, I want automated tests against the read-only specimen extensions, so that I verify autopsy detects known incompatibilities correctly.

#### Acceptance Criteria

1. THE Autopsy_Analyzer SHALL include a test suite that runs against `specimens/PixelBlock`
2. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert finding "MANIFEST_VERSION" is present
3. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert finding "BACKGROUND_SCRIPTS" is present
4. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert finding "BACKGROUND_PERSISTENT" is present
5. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert finding "WEB_REQUEST_BLOCKING" is present in manifest permissions
6. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert finding "WEB_REQUEST_BLOCKING_LISTENER" is present in bg.js with event name "onBeforeSendHeaders"
7. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert the blocking listener finding metadata includes URL filter `*://*.googleusercontent.com/proxy/*`
8. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert the blocking listener finding metadata includes extraInfoSpec containing "requestHeaders" and "blocking"
9. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert the blocking listener finding metadata includes `cancel: true` return behavior
10. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert the blocking listener finding metadata includes conditions for type check "image", URL substring "safe-img-pbza", and header check for Referer containing "//mail.google.com/"
11. WHEN analyzing specimens/PixelBlock, THE test suite SHALL assert finding "DEPRECATED_EXTENSION_API" is present in cs.js for "getURL" with five occurrences
12. THE Autopsy_Analyzer SHALL include a test suite that runs against `specimens/fake-request-header`
13. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert finding "MANIFEST_VERSION" is present
14. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert finding "BACKGROUND_SCRIPTS" is present with scripts datastore.js, policy.js, and events.js
15. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert finding "WEB_REQUEST_BLOCKING" is present in manifest permissions
16. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert finding "WEB_REQUEST_BLOCKING_LISTENER" is present in events.js for onBeforeSendHeaders
17. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert the blocking listener finding is classified as "dynamic header rewrite" in metadata
18. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert finding "CSP_UNSAFE_EVAL" is present in manifest.json
19. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert finding "BACKGROUND_DOM_STORAGE" is present in datastore.js for localStorage usage
20. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert finding "DEPRECATED_EXTENSION_API" is present in events.js for "onMessage"
21. WHEN analyzing specimens/fake-request-header, THE test suite SHALL assert finding "DEPRECATED_EXTENSION_API" is present in datastore.js for "sendMessage"

### Requirement 11: Migration Rule Integration

**User Story:** As an extension developer, I want fix recipes derived from the authoritative MV3 migration rules, so that I receive accurate and official guidance.

#### Acceptance Criteria

1. THE Autopsy_Analyzer SHALL load migration rules from `.kiro/steering/mv3-rules.md` at initialization
2. FOR ALL findings, THE fix recipe SHALL reference the corresponding section from MV3_Migration_Rules
3. WHEN a finding maps to an MV3_Migration_Rules section with a "Source" URL, THE fix recipe SHALL include the official Chrome documentation URL
4. WHEN MV3_Migration_Rules cannot be loaded, THE Autopsy_Analyzer SHALL emit a warning and continue with built-in fallback recipes
