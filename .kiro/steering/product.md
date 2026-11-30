---
inclusion: always
---

# Product: Ghost Manifest

## Users
1. **Extension developers** whose MV2 extensions were killed by Chrome's 2025–2026 deprecation (44,537 extensions removed from Web Store by 2026-08-31).
2. **Kiro users** who want to migrate any MV2 extension to MV3 using the Ghost Manifest power and MCP server.

## Problem
Chrome disabled Manifest V2 extensions in 2025 and purged all remaining MV2 listings from the Web Store in August 2026. Developers need to port extensions to MV3, but migration is non-trivial (service workers, declarativeNetRequest, permission model changes, CSP restrictions). Existing tools only rewrite APIs; they don't prove the ported extension behaves like the original.

## The 30-second demo
1. **Tombstone:** Chrome shows "PixelBlock is no longer supported."
2. **Autopsy:** Drop the repo into Ghost Manifest → shows cause-of-death diagnostics (persistent background page, webRequestBlocking, browser_action, chrome.extension.getBackgroundPage) with file:line references.
3. **Resurrection:** Click "Resurrect" → Kiro rewrites to MV3 via Ghost Manifest MCP; diff shown.
4. **Séance (proof of soul):** Split-screen: Firefox (MV2 original) and Chrome (MV3 port) run the same test scenario on a Gmail-like page. Both block the same tracking pixels. Report: "Soul match 14/14 behaviours."

## Judging criteria to optimize
- **Technological Implementation (Kiro depth):** Custom MCP server packaged as a Kiro Power, necromancer agent, steering docs with migration rules, property-based tests for DNR converter, Puppeteer harness, genuine logged use.
- **Innovation/Idea:** Only tool that proves behavioural equivalence by running both versions side-by-side; Firefox (still MV2-compatible) as the living "ghost."
- **Potential Impact:** Solves a real, recent mass-extinction event (44,537 extensions); ships as a reusable Kiro Power.
- **Design:** "Haunted but functional" UI; memorable metaphor (autopsy, séance, soul match).
- **Presentation:** Visual demo showing the tombstone → autopsy → resurrection → split-screen séance flow.

Also targeting: Best Demo (automatic), Blog, Social Blitz.
