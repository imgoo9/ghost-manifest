---
inclusion: fileMatch
fileMatchPattern: packages/autopsy/**,packages/dnr-converter/**
---

# Manifest V2 → V3 Migration Rules

Checklist for autopsy diagnostics and conversion. Each rule cites the official Chrome migration guide.

## 1. Manifest Version
- **MV2:** `"manifest_version": 2`
- **MV3:** `"manifest_version": 3`

---

## 2. Background Scripts → Service Workers
- **MV2:** `"background": { "scripts": [...], "persistent": true/false }` or `"background": { "page": "background.html" }`
- **MV3:** `"background": { "service_worker": "background.js", "type": "module" }` (ESM optional)

---

## 3. Browser Action / Page Action → Action
- **MV2:** `"browser_action": {...}` or `"page_action": {...}`
- **MV3:** `"action": {...}` (unified API)

---

## 4. Web Request Blocking → Declarative Net Request
- **MV2:** `"permissions": ["webRequest", "webRequestBlocking"]`, `chrome.webRequest.onBeforeRequest.addListener(..., {blocking: true})`
- **MV3:** `"permissions": ["declarativeNetRequest"]`, static or dynamic rules in `chrome.declarativeNetRequest`

---

## 5. chrome.extension.getBackgroundPage()
- **MV2:** `chrome.extension.getBackgroundPage()` returns the background page's `window` object.
- **MV3:** Removed. Use message passing or `chrome.storage`.

---

## 6. Programmatic Script/CSS Injection
- **MV2:** `chrome.tabs.executeScript(tabId, { code: "...", file: "..." })`
- **MV3:** `chrome.scripting.executeScript({ target: { tabId }, files: [...] })`

---

## 7. Host Permissions Split from Permissions
- **MV2:** `"permissions": ["https://example.com/*", "storage", ...]`
- **MV3:** `"permissions": ["storage", ...]`, `"host_permissions": ["https://example.com/*", ...]`

---

## 8. Content Security Policy (CSP)
- **MV2:** `"content_security_policy": "script-src 'self' 'unsafe-eval'; object-src 'self';"`
- **MV3:** `"content_security_policy": { "extension_pages": "script-src 'self'; object-src 'self';" }`
- **Impact:** `'unsafe-eval'` and inline scripts are **forbidden**.

---

## 9. Web Accessible Resources
- **MV2:** `"web_accessible_resources": ["icon.png", "content.js"]`
- **MV3:** `"web_accessible_resources": [{ "resources": ["icon.png"], "matches": ["https://example.com/*"] }]`

---

## 10. Remotely Hosted Code
- **MV2:** Extensions could load remote scripts via `<script src="https://cdn.example.com/lib.js">`.
- **MV3:** **Prohibited.** All code must be included in the extension package.
