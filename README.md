# 👻 Ghost Manifest

**Resurrect Manifest V2 Chrome extensions — and prove the ghost still behaves like the body.**

Chrome 138 turned Manifest V2 off for everyone in July 2025, and on 2026-08-31 the Chrome Web Store removed every
MV2 extension that was still listed (Chrome-Stats counted 44,537 of them on 2026-07-19). Many were small, useful,
open-source tools whose authors moved on. Porting one by hand is fiddly, and the scary part is not the port — it is
not knowing whether the port still *does the same thing*.

Ghost Manifest is a pipeline built with Kiro:

| Step | Package | What it does |
|---|---|---|
| 🩻 **Autopsy** | `packages/autopsy` | Static analysis (acorn AST + manifest rules) → "causes of death" with severity, file:line and a fix recipe. Extracts the *conditions* inside blocking `webRequest` listeners with light data-flow (e.g. `!url.includes(x)`, a referer check inside a header loop). |
| ⚗️ **Convert** | `packages/dnr-converter` | Blocking listeners → `declarativeNetRequest` rules; MV2 manifest → MV3 manifest. Property-based tests (fast-check): for generated URLs, the original filter and the DNR rule agree. Runtime-computed behaviour is never guessed — it becomes a `needs-agent` item. |
| ⚰️ **Resurrect** | `packages/resurrect` | Runs autopsy + converter into `resurrected/<name>/`; leftover JS is handed to the **necromancer** custom Kiro agent (`.kiro/agents/necromancer.json`). |
| 🕯️ **Séance** | `packages/seance` | The proof. Loads the **original MV2** extension in headless **Firefox** (which still runs MV2) and the **MV3 port** in headless **Chrome**, drives both through the same scripted page (a fake Gmail served over HTTPS through a local proxy, so URLs keep their real hosts and ports), and compares what each browser actually let through. Result: *soul match N/N*. |
| 🔌 **MCP + Power** | `packages/mcp-server`, `power/ghost-manifest` | The pipeline as MCP tools (`autopsy`, `resurrect`, `seance`, `list_mv3_rules`) and as a Kiro Power (Agent Plugins format), so any Kiro user can say "resurrect this extension". |
| 🪦 **Graveyard** | `apps/graveyard` | Static web UI: one tombstone per extension, autopsy, side-by-side code → rules, séance tables. |

## The result that matters

Specimen: [PixelBlock](specimens/PixelBlock) (MIT) — blocks e-mail open-tracking pixels in Gmail, MV2, blocking `webRequest`.

| Séance run | Tracker pixel | Whitelisted image | Verdict |
|---|---|---|---|
| Original MV2 in Firefox 161 | blocked | loaded | — |
| First MV3 port (1 rule, conditions not extracted) in Chrome 156 | blocked | **blocked** | ❌ MISMATCH 1/2 — the port over-blocked |
| Final MV3 port (2 rules: allow `safe-img-pbza` + block proxy images initiated from mail.google.com) | blocked | loaded | ✅ MATCH 2/2 |

Reports: [`reports/`](reports). Unit tests alone passed for the first port; the séance caught the bug.

Honest notes:
- Firefox 161 only cancelled the tracker when the MV2 manifest also had host permission for the initiating page, so the
  séance applies a one-line manifest shim to a temp copy of the original and records it in every report (`shims`).
- If Firefox isn't available, the séance falls back to a **recorded** MV2 oracle that was captured from a real Firefox
  run (`--recordOracle`) and says so in the report (`oracle: "recorded"`).
- Second specimen [fake-request-header](specimens/fake-request-header) (MIT) is **PARTIAL**: it rewrites request headers
  from user settings at runtime, so no static rule is correct; the pipeline emits 0 static rules and 3 `needs-agent` items
  (dynamic `updateDynamicRules` + `modifyHeaders`, service worker, runtime URL patterns) instead of guessing.

## Run it

Requirements: Node 20+ (tested on Node 24), Google Chrome; Firefox for the live séance (optional).

```bash
npm install
npx vitest run packages                       # 452 tests (unit + property-based)
npx tsx packages/autopsy/src/cli.ts specimens/PixelBlock
npx tsx packages/resurrect/src/cli.ts specimens/PixelBlock --out resurrected/PixelBlock
SEANCE_FIREFOX=/path/to/firefox SEANCE_CHROME=/path/to/chrome \
  npx tsx packages/seance/src/cli.ts --scenario pixelblock \
  --mv2 specimens/PixelBlock --mv3 resurrected/PixelBlock --out reports/pixelblock.seance.json
node apps/graveyard/scripts/build-data.mjs && (cd apps/graveyard && python3 -m http.server 8080)
```

MCP: `.kiro/settings/mcp.json` registers the server for this workspace; the Power lives in `power/ghost-manifest/`.

## How Kiro was used

Everything is logged with times, models, prompts and transcripts in [KIRO_LOG.md](KIRO_LOG.md) — including what Kiro got
wrong and what was edited by hand. Summary in [docs/DEVPOST.md](docs/DEVPOST.md).

- **Steering** (`.kiro/steering/`): product, tech, structure, and `mv3-rules.md` (MV3 migration rules with sources).
- **Specs** (`.kiro/specs/autopsy`, `.kiro/specs/dnr-converter`): requirements → design → tasks, with a human review gate
  that caught three factual errors about the specimens before any code was written.
- **Hooks** (`.kiro/hooks/`): tests on save, a PreToolUse guard that blocks writes to `specimens/` (the corpses are
  read-only), and a Stop hook that runs the séance tests.
- **Custom agent** `necromancer`: ported PixelBlock's JS (`getURL` → `runtime.getURL`, background page → service worker).
- **MCP**: Kiro used the project's own MCP server to resurrect the second specimen — and found a bug in it.
- **Vibe coding**: the Graveyard UI was vibe-coded without a spec (and needed more fixing — see the log).

## Layout

```
.kiro/        steering, specs, hooks, agents, settings/mcp.json
packages/     autopsy, dnr-converter, resurrect, seance, mcp-server
power/        ghost-manifest Kiro Power
apps/         graveyard (static UI)
specimens/    original MV2 extensions (MIT, unmodified, read-only)
resurrected/  MV3 ports
reports/      séance reports
```

License: MIT (see LICENSE). Specimens keep their own MIT licenses.
