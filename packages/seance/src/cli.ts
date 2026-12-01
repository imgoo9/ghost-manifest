#!/usr/bin/env tsx

import { startFixtureServer } from './fixture-server.js';
import { pixelblockScenario, firefoxShim } from './scenarios/pixelblock.js';
import { runFirefoxMv2, runChromeMv3, FIREFOX_PATH } from './browsers.js';
import { compare } from './compare.js';
import { loadRecordedOracle, writeOracle } from './fixture-server.js';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

interface Options {
  scenario?: string;
  mv2?: string;
  mv3?: string;
  out?: string;
  recorded?: string;
  recordOracle?: boolean;
}

function parseOptions(): Options {
  const { values } = parseArgs({
    options: {
      scenario: { type: 'string' },
      mv2: { type: 'string' },
      mv3: { type: 'string' },
      out: { type: 'string' },
      recorded: { type: 'string' },
      recordOracle: { type: 'boolean' },
    },
    strict: true,
  });
  return values as Options;
}

async function main() {
  const opts = parseOptions();

  if (!opts.scenario || !opts.mv2) {
    console.error('Usage: npx seance --scenario <name> --mv2 <path> [--mv3 <path>] [--out <file>] [--recorded <file>] [--recordOracle]');
    process.exit(1);
  }

  // Load scenario
  const scenario = pixelblockScenario;

  // Start fixture server
  const server = await startFixtureServer(scenario);

  let oracle: 'live' | 'recorded' = 'live';
  let mv2Hits: string[] = [];

  // Determine extension directories
  const mv2ExtDir = opts.mv2;
  const mv3ExtDir = opts.mv3 ? opts.mv3 : null;

  // Apply Firefox shim if needed (PixelBlock requires extra host permission)
  const shims: string[] = [];
  let finalMv2ExtDir = mv2ExtDir;

  if (opts.scenario === 'pixelblock') {
    const shimResult = firefoxShim(mv2ExtDir);
    finalMv2ExtDir = shimResult.extDir;
    shims.push('firefox-pixelblock-host-permission');
  }

  // Check Firefox using the resolved path from browsers.ts (env override, else default)
  const ffPath = FIREFOX_PATH;
  const ffExists = fs.existsSync(ffPath);

  let mv3Hits: string[] = [];

  // Handle recorded oracle fallback (explicit --recorded or env missing)
  if (opts.recorded) {
    if (!fs.existsSync(opts.recorded)) {
      console.error(`Recorded oracle path does not exist: ${opts.recorded}`);
      process.exit(1);
    }
    try {
      mv2Hits = loadRecordedOracle(opts.scenario, opts.recorded);
      oracle = 'recorded';
      console.log(`Using recorded MV2 oracle from ${opts.recorded}`);
    } catch (e) {
      console.error(`Failed to load recorded oracle: ${(e as Error).message}`);
      process.exit(1);
    }
  }

  // Run Firefox (MV2) - but only if not using recorded oracle
  if (oracle === 'live') {
    try {
      if (!ffExists) {
        console.warn('Firefox not found at resolved path, falling back to recorded oracle');
        oracle = 'recorded';
        mv2Hits = loadRecordedOracle(opts.scenario, opts.recorded);
      } else {
        await runFirefoxMv2(finalMv2ExtDir, server.proxyPort);
        // Snapshot and clear hits after Firefox run
        mv2Hits = server.hits.splice(0);
      }
    } catch (e) {
      console.warn(`Firefox run failed: ${(e as Error).message}, falling back to recorded oracle`);
      oracle = 'recorded';
      mv2Hits = loadRecordedOracle(opts.scenario, opts.recorded);
    }
  }

  // Run Chrome (MV3)
  try {
    if (mv3ExtDir) {
      await runChromeMv3(mv3ExtDir, server.proxyPort);
    } else {
      await runChromeMv3(null, server.proxyPort);
    }
    // Snapshot and clear hits after Chrome run
    mv3Hits = server.hits.splice(0);
  } catch (e) {
    console.error(`Chrome run failed: ${(e as Error).message}`);
  }

  // Record oracle if requested (after successful Firefox run)
  if (opts.recordOracle && oracle === 'live') {
    try {
      const writtenPath = writeOracle(opts.scenario, mv2Hits);
      console.log(`Recorded MV2 oracle to ${writtenPath}`);
    } catch (e) {
      console.error(`Failed to record oracle: ${(e as Error).message}`);
    }
  }

  // Compare
  const report = compare(opts.scenario, scenario, mv2Hits, mv3Hits, shims, oracle);

  // Output results
  console.log('\n=== SEANCE REPORT ===');
  console.log(`Scenario: ${report.scenario}`);
  console.log(`Oracle: ${report.oracle}`);
  console.log(`Verdict: ${report.verdict}`);
  console.log('\nProbes:');
  report.probes.forEach((p) => {
    const status = p.match ? '✓' : '✗';
    console.log(`  ${status} ${p.name} (${p.url})`);
    console.log(`    MV2: ${p.mv2}, MV3: ${p.mv3}, Expected: ${p.expected}`);
  });

  if (report.shims.length > 0) {
    console.log(`\nShims applied: ${report.shims.join(', ')}`);
  }

  // Write output file if requested
  if (opts.out) {
    const outDir = path.dirname(opts.out);
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }
    fs.writeFileSync(opts.out, JSON.stringify(report, null, 2));
    console.log(`\nReport written to ${opts.out}`);
  }

  // Cleanup
  server.close();

  // Clean up shim temp dir if we used one
  if (opts.scenario === 'pixelblock' && finalMv2ExtDir) {
    const shimTempDir = path.dirname(path.dirname(finalMv2ExtDir));
    try {
      fs.rmSync(shimTempDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  }

  // Exit with appropriate code
  process.exit(report.verdict === 'MATCH' ? 0 : 1);
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
