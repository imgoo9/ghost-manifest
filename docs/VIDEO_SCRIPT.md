# Demo video script — target 2:45 (hard limit < 3:00)

Format: screen recording + voice-over (English). 1920×1080. Captions burned in.
Assets to capture (all reproducible on the box): graveyard UI (apps/graveyard), terminal runs, Kiro CLI transcripts
(docs/kiro-transcripts/), séance reports. A real split-screen of the two headless browsers needs a headed run; if that is not possible,
show screenshots captured by puppeteer from each browser plus the live proxy hit log (say so on screen: "headless capture").

| Time | Picture | Voice-over |
|---|---|---|
| 0:00–0:15 | Black screen → headline "Aug 31, 2026: Chrome Web Store removes every remaining Manifest V2 extension". Counter "44,537 still listed in July (Chrome-Stats)". | "This summer, Chrome buried tens of thousands of extensions. Many were small open-source tools that still worked — their authors just moved on." |
| 0:15–0:30 | Graveyard UI, two tombstones fade in. | "Ghost Manifest digs them up, ports them to Manifest V3, and then does the part nobody does: it proves the ghost still behaves like the body." |
| 0:30–0:55 | Click PixelBlock → Autopsy tab (4 fatal, 7 wounds). Zoom on bg.js listener. | "PixelBlock blocks e-mail tracking pixels in Gmail. Autopsy finds why it died: a blocking webRequest listener, a persistent background page… and it reads the listener's logic: block proxy images from Gmail, unless the URL is whitelisted." |
| 0:55–1:15 | Resurrection tab: MV2 code left, two DNR rules right. | "The converter turns that logic into two declarativeNetRequest rules. Anything it can't express statically, it refuses to guess and hands to a custom Kiro agent, the necromancer." |
| 1:15–1:50 | Séance tab: first report MISMATCH 1/2 (red). Then terminal: séance run, Firefox MV2 vs Chrome MV3, proxy log lines. | "Then the séance. The original runs in Firefox, which still speaks MV2. The port runs in Chrome. Same fake Gmail, real hostnames over HTTPS through a local proxy. Our first port passed every unit test — and the séance caught it blocking an image the original allowed." |
| 1:50–2:05 | Second report MATCH 2/2 (green), "Soul match 2/2". | "After Kiro added data-flow extraction for the whitelist, the ghost matches the body: two out of two behaviours." |
| 2:05–2:35 | Fast montage: .kiro/steering, spec requirements with review notes, hooks JSON (specimen guard), necromancer agent, Kiro CLI calling @ghost-manifest/resurrect, power/plugin.json, KIRO_LOG.md scroll. | "Kiro built it: steering with MV3 rules, specs with a human review gate, hooks that keep the corpses read-only, a custom agent, and our own MCP server — which Kiro used on the second extension and found a bug in. Everything, including Kiro's mistakes, is in the log." |
| 2:35–2:45 | Tombstones: PixelBlock RESURRECTED, Fake Request Header PARTIAL. Logo. | "Some ghosts need more help — and Ghost Manifest tells you exactly which. Resurrect your extension." |

Honesty checks before recording: no claim of "fully automatic"; the second specimen is PARTIAL; the Firefox shim is
mentioned in the README and visible in the report.

## What was actually produced (2026-12-01)
- `ghost-manifest-demo.mp4`: 1:58, 1920×1080, 30 fps, H.264 + AAC, captions burned in; separate `.srt` for YouTube.
- Voice-over: synthetic voice (Piper TTS, `en_US-ryan-high`), generated locally from the lines above (slightly shortened).
- No live screen recording. Every frame carries a corner label saying what it is: `SLIDE`, `REAL UI · headless Chrome
  screenshot`, `REAL RUN · headless browser screenshots (probe images enlarged for video)`, `REPO FILES`, or
  `KIRO CLI TRANSCRIPT`.
- The browser frames come from a real run (Firefox 161 + original MV2, Chrome 156 + MV3 ports) on the same hosts and
  URLs as the séance scenario; only the two probe images were swapped for large labelled PNGs so they are visible.
