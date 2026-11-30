---
inclusion: fileMatch
fileMatchPattern: packages/autopsy/**,packages/dnr-converter/**
---

# Manifest V2 → V3 Migration Rules

Checklist for autopsy diagnostics and conversion. Each rule cites the official Chrome migration guide.

## 1. Manifest Version
- **MV2:** `"manifest_version": 2`
- **MV3:** `"manifest_version": 3`
- **Source:** https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3

---

## 2. Background Scripts → Service Workers
- **MV2:** `"background": { "scripts": [...], "persistent": true/false }` or `"background": { "page": "background.html" }`
- **MV3:** `"background": { "service_worker": "background.js", "type": "module" }` (ESM optional)
- **Impact:** Service workers have no DOM, no `window`, no `localStorage`, no `XMLHttpRequest`, no `<script>` tag execution. Use `chrome.storage` and `fetch`. No persistent state between events.
- **Source:** https://developer.chrome.com/docs/extensions/develop/migrate/to-service-workers

---

## 3. Browser Action / Page Action → Action
- **MV2:** `"browser_action": {...}` or `"page_action": {...}`
- **MV3:** `"action": {...}` (unified API)
- **API:** `chrome.browserAction.*` / `chrome.pageAction.*` → `chrome.action.*`
- **Source:** https://developer.chrome.com/docs/extensions/reference/api/action

---

## 4. Web Request Blocking → Declarative Net Request
- **MV2:** `"permissions": ["webRequest", "webRequestBlocking"]`, `chrome.webRequest.onBeforeRequest.addListener(..., {blocking: true})`
- **MV3:** `"permissions": ["declarativeNetRequest"]`, static or dynamic rules in `chrome.declarativeNetRequest`
- **Impact:** Cannot inspect or modify request bodies dynamically; must express blocking logic as declarative rules (urlFilter, resourceTypes, etc.). Max rules per static ruleset: 50,000; dynamic: 5,000.
- **Source:** https://developer.chrome.com/docs/extensions/develop/migrate/to-declarative-net-request

---

## 5. chrome.extension.getBackgroundPage()
- **MV2:** `chrome.extension.getBackgroundPage()` returns the background page's `window` object.
- **MV3:** Removed. Use message passing (`chrome.runtime.sendMessage`) or `chrome.storage` to communicate with the service worker.
- **Source:** https://developer.chrome.com/docs/extensions/reference/api/extension#method-getBackgroundPage (marked deprecated)

---

## 6. Programmatic Script/CSS Injection
- **MV2:** `chrome.tabs.executeScript(tabId, { code: "...", file: "..." })`, `chrome.tabs.insertCSS(...)`
- **MV3:** `chrome.scripting.executeScript({ target: { tabId }, files: [...], func: ... })`, `chrome.scripting.insertCSS(...)`
- **Impact:** `code` parameter (string of JS) is removed; must use `files` or `func` (serialized function). No `eval`-like execution.
- **Source:** https://developer.chrome.com/docs/extensions/reference/api/scripting

---

## 7. Host Permissions Split from Permissions
- **MV2:** `"permissions": ["https://example.com/*", "storage", ...]` (all in one array)
- **MV3:** `"permissions": ["storage", ...]`, `"host_permissions": ["https://example.com/*", ...]`
- **Impact:** Host permissions are now requested separately and can be granted by the user at runtime.
- **Source:** https://developer.chrome.com/docs/extensions/develop/migrate/api-calls#move-host-permissions

---

## 8. Content Security Policy (CSP)
- **MV2:** `"content_security_policy": "script-src 'self' 'unsafe-eval'; object-src 'self';"`
- **MV3:** `"content_security_policy": { "extension_pages": "script-src 'self'; object-src 'self';" }` (object form)
- **Impact:** `'unsafe-eval'` and inline scripts are **forbidden**. No remote hosted code (all scripts must be bundled in the extension package). `wasm-unsafe-eval` is allowed for WebAssembly.
- **Source:** https://developer.chrome.com/docs/extensions/develop/migrate/improve-security

---

## 9. Web Accessible Resources
- **MV2:** `"web_accessible_resources": ["icon.png", "content.js"]` (array of strings)
- **MV3:** `"web_accessible_resources": [{ "resources": ["icon.png"], "matches": ["https://example.com/*"] }]` (array of objects with `resources` + `matches`)
- **Impact:** Must specify which origins can access each resource.
- **Source:** https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources

---

## 10. Remotely Hosted Code
- **MV2:** Extensions could load remote scripts via `<script src="https://cdn.example.com/lib.js">` or fetch+eval.
- **MV3:** **Prohibited.** All code must be included in the extension package. Data and configuration fetched remotely are allowed; executable code is not.
- **Source:** https://developer.chrome.com/docs/extensions/develop/migrate/improve-security#remove-remote-code

---

## UNVERIFIED (needs field testing)
- Maximum dynamic rule count for declarativeNetRequest in practice (documented as 5,000 per ruleset, 10 dynamic rulesets; real-world performance TBD).
- WebDriver BiDi `browser.addons.install` stability in Firefox headless mode (official API, but limited test coverage found in public specimens).
- Chrome extension service worker lifecycle edge cases (how long does the worker stay alive after the last event? does `chrome.alarms` reliably wake it?).

**When in doubt, mark as UNVERIFIED and test empirically.**
