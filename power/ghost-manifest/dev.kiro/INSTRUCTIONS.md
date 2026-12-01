# Ghost Manifest Power

Use this power to migrate Manifest V2 extensions to Manifest V3.

## Workflow

1. **Autopsy** - Run the `autopsy` tool on an MV2 extension directory to get diagnostics (cause-of-death findings).
2. **Resurrect** - Run the `resurrect` tool to generate an MV3 port with DNR rules; output includes `rules.json`.
3. **Manual review** - Hand `needs-agent.json` items to the necromancer agent for special cases, or port by hand if needed.
4. **Séance** - Run the `seance` tool to verify behavioral equivalence between Firefox (MV2) and Chrome (MV3).

## Prerequisites

- Local Firefox and Chrome/Chromium browsers installed (required for live séance).
- If browsers unavailable, use `--recorded` fallback with recorded oracle files.

## Output

- `autopsy` returns full JSON report + human-readable summary.
- `resurrect` creates output directory with `manifest.json`, `rules.json`, `autopsy.json`, `needs-agent.json`.
- `seance` returns match/mismatch verdict with per-probe results.

**Done on MATCH only.**
