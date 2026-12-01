# Kiro usage log (truthful record)

Everything in this repo is tagged by who produced it. Nothing under /.kiro is hand-faked.

| When (KST) | Who | What |
|---|---|---|
| 2026-11-30 20:00 | bounty-bot (not Kiro) | Installed kiro-cli 3.7.1 via official installer. Research, idea dedupe, plan (docs/). No app code yet. |
| 2026-11-30 20:04– | — | Waiting for Kiro device-flow login (GitHub). |
| 2026-11-30 20:22 | bounty-bot | Kiro login confirmed (GitHub, KIRO FREE plan, 50 credits/month, resets 12/01). Copied MIT specimens PixelBlock and fake-request-header into specimens/ (third-party code, unmodified). |
| 2026-11-30 20:24 | **Kiro CLI 3.7.1** (claude-sonnet-4.5, headless `kiro-cli chat --no-interactive`) | Generated all four `.kiro/steering/*.md` files from docs/ (prompt + transcript: notes/kiro-run-steering.log). ~1.9 credits. |
| 2026-11-30 20:30–20:47 | **Kiro CLI spec mode** (claude-sonnet-4.5) | `--mode spec` feature spec `autopsy`: requirements.md (EARS) → human review found 3 factual errors about the specimens (getURL vs getBackgroundPage, onBeforeSendHeaders + conditional cancel, localStorage in background) → Kiro revised → design.md → tasks.md (16 tasks / 42 subtasks). Transcript: notes/kiro-spec-autopsy.log. ~11 credits. |
| 2026-11-30 20:50 | Kiro CLI spec mode (qwen3-coder-next) | Started task run; implemented tasks 1–2 then failed on tool-name errors + an auth-token expiry. notes/kiro-run-autopsy-tasks.log |
| 2026-11-30 20:58–21:58 | Kiro CLI (minimax-m2.5, default mode, `-a`) | Implemented tasks 3–14 of autopsy with tests (188/190 passing at 50-min timeout). notes/kiro-run-autopsy-tasks2.log. ~26 credits. |
| 2026-11-30 21:55 | bounty-bot (human-role debugging, no code edits) | Diagnosed the 2 failures (assignment-based cancel; named-function listener) and wrote the bug report prompt. |
| 2026-11-30 21:57–22:03 | Kiro CLI (qwen3-coder-next, default mode) | Fixed both bugs + broken scratch test → 191/191 tests. notes/kiro-run-autopsy-fix-qwen.log. ~0.34 credits. |
| 2026-11-30 21:20 | bounty-bot (not Kiro) | Feasibility spike in .spike/ (gitignored): headless Firefox 161 installs PixelBlock MV2 as a temporary add-on; Chrome 156 refuses it: "Cannot install extension because it uses an unsupported manifest version." Found that a non-default port breaks PixelBlock's referer check → séance needs a proxy so URLs keep default ports. |
| 2026-11-30 22:04–22:11 | Kiro CLI (qwen3-coder-next) | Attempted autopsy tasks 13–16 + structured listener conditions. Stopped mid-edit by "You've reached your monthly usage limit" (50/50 credits, KIRO FREE). Half-applied edits (duplicate declarations, 3 test files failing) kept on branch `wip/kiro-autopsy-finish`; main stays at the last green commit (191/191). notes/kiro-run-autopsy-finish.log |
| 2026-12-01 ~13:00 | — | Monthly credits reset (KIRO FREE, 50). All 12/01 runs below use qwen3-coder-next (0.05x) in default (non-spec) mode, headless `-a`. Credits for 15:20–16:08 runs combined: ~22 of 50. |
| 2026-12-01 15:20–15:30 | Kiro CLI | Finished autopsy: CLI (`packages/autopsy/src/cli.ts`) + structured listener conditions; 192 tests. notes/kiro-run-autopsy-finish2.log |
| 2026-12-01 15:30–15:39 | Kiro CLI | dnr-converter: wrote `.kiro/specs/dnr-converter/` (requirements/design/tasks) and implemented it with fast-check PBT; also fixed an autopsy content-script false positive; 219 tests. notes/kiro-run-dnr.log |
| 2026-12-01 15:39 | bounty-bot (human-role review, no code edits) | Reviewed converter output against Chrome DNR docs; reported 4 bugs (header regex, `enabled` flag, host_permissions, web_accessible_resources object form). |
| 2026-12-01 15:39–15:43 | Kiro CLI | Fixed the 4 converter bugs; 227 tests. notes/kiro-run-dnr-fix.log |
| 2026-12-01 15:43–15:49 | Kiro CLI | Created `.kiro/hooks/` (test-on-save, specimen write guard, Stop-time séance gate), `.kiro/agents/necromancer.json` custom agent, and `packages/resurrect` CLI; 230 tests. notes/kiro-run-hooks-agent-resurrect.log |
| 2026-12-01 15:49–15:55 | Kiro CLI `--agent necromancer` | Ported PixelBlock JS to MV3 (getURL → runtime.getURL, background page → minimal service worker), wrote PORT_NOTES.md. kiro-cli auto-upgraded the agent config format (old copy kept as .bak). notes/kiro-run-necromancer-pixelblock.log |
| 2026-12-01 15:56 | bounty-bot (human-role review) | Found the resurrect CLI wrote placeholder rules instead of calling dnr-converter. |
| 2026-12-01 15:56–16:04 | Kiro CLI | Wired dnr-converter into resurrect (rules array, convertManifest). During this run Kiro deleted `resurrected/PixelBlock/`; bounty-bot restored it with `git restore resurrected/`. 231 tests. notes/kiro-run-resurrect-fix.log |
| 2026-12-01 16:04–16:08 | Kiro CLI | Made resurrect always autopsy the original specimen. Kiro also relaxed a test to expect 1 rule (only resourceType was extracted) — flagged as a real gap, not accepted as final. notes/kiro-run-resurrect-fix2.log |
| 2026-12-01 16:08–16:23 | Kiro CLI | Light data-flow condition extraction in autopsy (negated `url.indexOf(x) > 0` → urlNotContains; referer check inside a requestHeaders loop → headerContains). PixelBlock now resurrects to 2 DNR rules (allow `safe-img-pbza` at higher priority; block `||googleusercontent.com/proxy/` image requests initiated from mail.google.com). Run hit the 15-min timeout with 1 stale test left. ~7.3 credits (29.28/50 used). notes/kiro-run-conditions.log |
| 2026-12-01 16:25 | bounty-bot (hand edit) | Changed 2 lines of that stale test expectation (1 → 2 rules, order allow/block). 427/427 tests. |
