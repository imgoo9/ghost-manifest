# dnr-converter Design

## Architecture
- Single `src/index.ts` module exporting: `convertMatchPattern`, `convertListener`, `convertManifest`, `matchesMatchPattern`, `matchesUrlFilter`, `convertToDNRRules`
- All pure functions, no side effects

## Core Functions

### convertMatchPattern(pattern: string) -> DNRUrlFilterInfo
- Parse MV2 pattern `*://*.example.com/path/*`
- Return `{ urlFilter: '||example.com/path/', schemes?: string[], hosts?: string[] }`
- Support `*://*`, `https://*`, `http://*.example.com/*`

### convertListener(meta: ListenerMetadata) -> { rules: DNRRule[], needsAgent: string[] }
- Input: `eventName`, `urlPatterns`, `resourceTypes`, `extraInfoSpec`, `returnBehaviors`, `conditions[]`
- Output: DNR rules array + needsAgent notes
- Handle: cancel→block, redirectUrl→redirect, modifyHeaders→needsAgent
- Map resourceTypes, headers, urlNotContains conditions

### matchesMatchPattern(url: string, pattern: string) -> boolean
- Exact MV2 match pattern semantics
- Handle `*://*`, scheme wildcards, host wildcards

### matchesUrlFilter(url: string, filter: string) -> boolean
- DNR urlFilter semantics
- Prefix `||` matches host and subsequent path

### convertManifest(mv2Manifest, rulesFile) -> { mv3Manifest, needsAgent: string[] }
- Convert to manifest_version: 3
- background.service_worker (single file or note for multiple)
- browserAction/pageAction → action
- permissions → host_permissions + declarativeNetRequest
- Drop webRequestBlocking, add declarativeNetRequestWithHostAccess
- CSP object form (no unsafe-eval unless needsAgent)
- web_accessible_resources as object array

## Rules File Format
- Single `dnr_rules.json` with DNR rule objects
- rule_resources: `[ { "id": "ruleset_1", "path": "dnr_rules.json" } ]`
