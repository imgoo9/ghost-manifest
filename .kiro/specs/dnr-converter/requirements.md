# dnr-converter Requirements

## Overview
Convert MV2 `chrome.webRequest` blocking listeners to MV3 `declarativeNetRequest` rules where possible, and identify cases that require runtime agent code.

## Requirements (EARS-style)

1. **urlFilter conversion**: Convert MV2 wildcard match patterns (`*://*.example.com/path/*`) to DNR `urlFilter` format (`||example.com/path/`)

2. **Condition mapping**: Map MV2 listener conditions to DNR conditions:
   - `resourceType` → `condition.resourceTypes` (map: image→image, main_frame→main_frame, sub_frame→sub_frame, script→script, stylesheet→stylesheet, xmlhttprequest→xmlhttp_request, etc.)

3. **Header condition**: Detect `headerContains` with specific header/value pairs → `condition.initiatorDomains` or `condition.requestHeaders`

4. **Negative URL filter**: Detect `urlNotContains` patterns → emit additional allow rule with higher priority

5. **Cancel behavior**: `cancel` return behavior → DNR block rule with `action: { type: "block" }`

6. **ModifyHeaders behavior**: `modifyHeaders` with classification `dynamic header rewrite` → no static rule; emit `needsAgent` item explaining runtime rule creation required

7. **Manifest conversion**: Convert MV2 manifest to MV3:
   - `manifest_version: 3`
   - `background.service_worker` (single file or note for multiple scripts)
   - `browserAction/pageAction` → `action`
   - `permissions` → `host_permissions` + `declarativeNetRequest`
   - Drop `webRequestBlocking` permission
   - Add `declarativeNetRequest` with `declarative_net_request.rule_resources`
   - `web_accessible_resources` as object array with `matches`

8. **CSP fix**: Replace CSP string with object form, remove `unsafe-eval` (emit `needsAgent` if eval was needed)

9. **Content scripts**: Keep content scripts; move `matches` from `content_scripts` to `host_permissions` if needed

10. **Matcher functions**: Export `matchesMatchPattern(url, pattern)` and `matchesUrlFilter(url, filter)` for testing/verification

11. **PixelBlock test case**: Handle exact input from PixelBlock specimen (urlPatterns: `['*://*.googleusercontent.com/proxy/*']`, conditions with resourceType/urlNotContains/headerContains, returnBehaviors: `['cancel']`)

12. **Fast-check property**: For any generated http(s) URL, `matchesMatchPattern(url, p) === matchesUrlFilter(url, convertMatchPattern(p).urlFilter)` for host-wildcard patterns
