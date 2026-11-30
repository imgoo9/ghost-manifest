---
inclusion: always
---

# Monorepo Structure

```
ghost-manifest/
├── packages/
│   ├── autopsy/           # Static analyzer: MV2 → cause-of-death report
│   ├── dnr-converter/     # webRequest → declarativeNetRequest rule generator
│   ├── seance/            # Puppeteer harness: run MV2 (Firefox) vs MV3 (Chrome), diff behaviours
│   └── mcp-server/        # MCP server exposing autopsy, convert_dnr, seance
├── apps/
│   └── graveyard-ui/      # Vite + vanilla TS UI: tombstone, autopsy, séance replay
├── power/                 # Kiro Power package: MCP + steering for "resurrect this extension"
├── specimens/             # READ-ONLY: MV2 extension corpses (PixelBlock, fake-request-header)
├── .kiro/
│   ├── steering/          # This directory: product.md, tech.md, structure.md, mv3-rules.md
│   ├── specs/             # Kiro-generated specs for each component
│   └── hooks/             # Pre-tool guard (block edits to specimens/), on-save tests, on-task-done séance
└── KIRO_LOG.md            # Genuine log of Kiro usage (required for submission write-up)
```

## Key Rules
- **specimens/ is read-only.** A pre-tool hook blocks any write operation to `specimens/**` to preserve the original "corpse" state.
- Each `packages/*` is a standalone npm package with its own `package.json`, `tsconfig.json`, `src/`, and `test/`.
- The `power/` directory contains the Kiro Power manifest, MCP server wrapper, and steering docs that will be distributed to other Kiro users.
