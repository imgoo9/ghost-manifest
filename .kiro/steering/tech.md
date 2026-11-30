---
inclusion: always
---

# Tech Stack

## Runtime & Language
- **Node.js 24** (LTS) + **TypeScript** in **ESM** mode.
- Strict `tsconfig.json`: `"module": "ESNext"`, `"moduleResolution": "bundler"`, `"strict": true`, no implicit any.

## Testing
- **vitest** for unit and integration tests.
- **fast-check** for property-based testing (DNR converter: for generated URLs, original filter match ⇔ DNR rule match).

## Core Libraries
- **acorn** (ESM parser) for AST analysis of extension source code.
- **puppeteer** for controlling Chrome (MV3 port) and Firefox (MV2 original) in headless mode; WebDriver BiDi for Firefox extension installation.
- **@modelcontextprotocol/sdk** for the MCP server that exposes autopsy, convert_dnr, and seance operations as a Kiro Power.

## UI
- **Vanilla TypeScript + Vite** for the graveyard-ui (no framework).
- Static build output; no backend runtime required.

## Constraints
- **No paid services or APIs.** Everything runs locally.
- **No unsafe-eval or remote code execution** (MV3 CSP compliance applies to our own code as well).

## Browsers
- Chrome (latest stable) for MV3 testing.
- Firefox (latest stable) for MV2 "ghost" reference; uses WebDriver BiDi `browser.addons.install` for temporary extension loading.
