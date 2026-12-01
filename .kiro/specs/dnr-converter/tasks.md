# dnr-converter Tasks

1. **Implement convertMatchPattern()** - Parse MV2 pattern to DNR urlFilter format
2. **Implement matchesMatchPattern() and matchesUrlFilter()** - Matcher functions for testing
3. **Implement convertListener()** - Convert webRequest listener metadata to DNR rules
4. **Implement convertManifest()** - Convert MV2 manifest to MV3
5. **Write unit tests** - PixelBlock test case, basic conversions
6. **Write fast-check properties** - URL matcher equivalence property
7. **Fix autopsy service-worker-rules.ts** - DOM/window/localStorage only for background scripts (not content scripts)
8. **Run tests** - `npx vitest run packages/dnr-converter` and `npx vitest run packages/autopsy` green
