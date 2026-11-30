# Ghost Manifest (working name) – build plan

**One line:** 44,537 Chrome extensions were buried on 2026-08-31. Ghost Manifest performs the autopsy, lets Kiro
resurrect the extension as Manifest V3, then holds a séance: the original runs in Firefox (MV2 still lives there),
the resurrected one runs in Chrome, the same scripted scenario plays in both, and the app shows whether the soul matches.

Category: Resurrection. Bonus tracks worth entering: Best Demo (automatic), Blog, Social Blitz.

## 30-second demo
1. Chrome: PixelBlock shows "This extension is no longer supported" (tombstone).
2. Drop the repo into Ghost Manifest → autopsy: cause of death lines (persistent background page, webRequestBlocking,
   browser_action, chrome.extension.getBackgroundPage …) with file:line.
3. "Resurrect" → Kiro (via the Ghost Manifest power/MCP) rewrites to MV3; diff shown.
4. Séance: split screen, Firefox-MV2 vs Chrome-MV3 open the same test Gmail-like page; both block the same tracking pixels;
   "Soul match 14/14 behaviours".

## Components (each a Kiro spec; code to be produced by Kiro, not by hand)
1. `autopsy` – static analyzer (acorn AST + manifest rules) → causes of death with severity and fix recipe.
2. `dnr-converter` – webRequest blocking listeners with static filters → declarativeNetRequest rules; property-based tests
   (fast-check): for generated URLs, original filter match ⇔ DNR rule match.
3. `seance` – Puppeteer harness: install original in Firefox (WebDriver BiDi installExtension) and port in Chrome,
   run a scenario file, record blocked requests / DOM mutations / storage, diff → "soul match" report.
4. `ghost-manifest-mcp` – MCP server exposing autopsy, convert_dnr, seance; packaged as a **Kiro Power** with steering
   (MV3 migration rules with sources) so any Kiro user can say "resurrect this extension".
5. `graveyard` web UI – haunted but functional: tombstone per extension, autopsy report, split-screen séance replay.

## Kiro usage plan (genuine, recorded in KIRO_LOG.md)
- Steering: product.md / tech.md / structure.md (Kiro-generated, then edited) + mv3-rules.md (rules with doc links).
- Specs via `/spec new` in Kiro CLI for each component; approve/revise at each gate; run tasks in waves.
- Hooks: on save run unit + PBT for converter; on task done run séance regression on both specimens; pre-tool guard
  that blocks edits to /specimens (keeps the "corpse" untouched).
- Custom agent `necromancer` (MV3 port agent with restricted tools + MCP) – used for the actual extension rewrite.
- MCP: our own server + Chrome DevTools/Puppeteer docs if available.
- Write-up compares spec-driven components vs one vibe-coded component (UI polish) honestly.

## Schedule (KST)
- 11/30–12/1: Kiro login, steering, specs 1–2, autopsy + converter + PBT.
- 12/2: séance harness (highest risk: Firefox extension install via BiDi), MCP + power.
- 12/3: UI, resurrect both specimens end-to-end, deploy static UI (needs approval), record video.
- 12/4: write-up, blog draft, final checks. Submit before 12/5 07:00 KST (needs user approval).

## Risks
- Firefox headless + extension install on this box (fallback: compare against recorded MV2 behaviour from an older
  Chromium build, or a JS shim that executes MV2 background code with a webRequest emulator).
- Kiro credits: free plan may run out → request hackathon credits (form, user's Kiro email).
- Public GitHub repo + YouTube upload need the user's accounts.
