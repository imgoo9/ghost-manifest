# Port Notes: PixelBlock MV2 → MV3

## Changes Made

### manifest.json
- Changed `manifest_version` from 2 to 3 (already done)
- Removed `webRequest` and `webRequestBlocking` permissions (now covered by declarativeNetRequest)
- Added `declarativeNetRequest` permission
- Split `host_permissions` from `permissions` array:
  - Added `*://mail.google.com/*` to host_permissions (was missing but required for content script)
  - Kept `*://*.googleusercontent.com/proxy/*` in host_permissions
- Removed `background.persistent` (service workers are non-persistent by default in MV3)

### bg.js
- Removed entire `chrome.webRequest.onBeforeSendHeaders.addListener()` call (lines 1-23)
- Added comment explaining that webRequest blocking is now fully covered by rules.json

### cs.js
- Line 6: `chrome.extension.getURL('scripts/gmail.min.js')` → `chrome.runtime.getURL('scripts/gmail.min.js')`
- Line 10: `chrome.extension.getURL('scripts/main.js')` → `chrome.runtime.getURL('scripts/main.js')`
- Line 16: `chrome.extension.getURL('images/track-block.png')` → `chrome.runtime.getURL('images/track-block.png')`
- Line 22: `chrome.extension.getURL('scripts/bootstrap.js')` → `chrome.runtime.getURL('scripts/bootstrap.js')`
- Line 27: `chrome.extension.getURL('styles/bootstrap.css')` → `chrome.runtime.getURL('styles/bootstrap.css')`

### scripts/*.js
- No changes required (no `chrome.extension.*` API usage found)

### rules.json
- No changes (empty ruleset - all webRequest blocking logic was removed from bg.js)
