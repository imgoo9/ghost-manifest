---
name: Resurrect Extension
description: Guide to migrate an MV2 extension to MV3 using Ghost Manifest tools
---

# Resurrect Extension

A step-by-step guide to migrate a Manifest V2 extension to Manifest V3.

## Prerequisites

- Local Firefox and Chrome/Chromium browsers installed (required for séance verification).
- Or recorded oracle files for offline verification.

## Steps

1. **Run Autopsy Tool**
   - Call the `autopsy` tool on the MV2 extension directory.
   - Review the findings (fatal/wound/scar).
   - Note `WEB_REQUEST_BLOCKING_LISTENER` findings for DNR conversion.

2. **Run Resurrect Tool**
   - Call the `resurrect` tool: `{extensionDir}` and `{outDir}`.
   - The tool generates `manifest.json`, `rules.json`, `autopsy.json`, `needs-agent.json`.
   - Review `needs-agent.json` for special cases requiring manual handling.

3. **Manual Review (if needed)**
   - If `needs-agent.json.required === true`, hand the items to the necromancer agent.
   - Otherwise, the resurrected output is ready for testing.

4. **Run Séance Tool**
   - Call the `seance` tool with `--scenario pixelblock --mv2 <outDir> --mv3 <outDir>`.
   - If browsers are unavailable, use `--recorded <oracle_file>`.

5. **Verify**
   - Check the verdict: **MATCH** = migration successful, **MISMATCH** = investigate probe failures.
   - Only mark this skill done when the séance reports **MATCH**.

## Output Files

- `manifest.json` — MV3 manifest
- `rules.json` — DNR rules
- `autopsy.json` — full diagnostic report
- `needs-agent.json` — agent assistance requirements

## Troubleshooting

- If Firefox or Chrome not found, fall back to recorded oracle.
- If `MISMATCH`, check per-probe results and compare `mv2Hits` vs `mv3Hits`.
