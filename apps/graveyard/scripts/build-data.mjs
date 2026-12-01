#!/usr/bin/env node

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, resolve, dirname, basename } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// This script lives in apps/graveyard/scripts/
// so the repo root is three levels up
const rootDir = resolve(__dirname, '..', '..', '..');

const specimensDir = join(rootDir, 'specimens');
const resurrectedDir = join(rootDir, 'resurrected');
const reportsDir = join(rootDir, 'reports');
const autopsyCliPath = join(rootDir, 'packages', 'autopsy', 'src', 'cli.ts');

// Get list of specimens
const specimenNames = ['PixelBlock', 'fake-request-header'];

const output = [];

for (const name of specimenNames) {
  const specimenPath = join(specimensDir, name);
  const resurrectedPath = join(resurrectedDir, name);
  const reportName = name.toLowerCase().replace(/\s+/g, '-');
  
  console.log(`Processing ${name}...`);
  
  // Run autopsy from root directory with absolute paths
  try {
    const cmd = `node -r tsx packages/autopsy/src/cli.ts ${specimenPath} --json; echo "EXIT_CODE:$?"`;
    const result = execSync(cmd, {
      encoding: 'utf-8',
      cwd: rootDir,
      shell: '/bin/bash'
    });
    // Extract JSON output (everything before the EXIT_CODE line)
    const lines = result.split('\n');
    let jsonStr = '';
    for (let i = 0; i < lines.length - 1; i++) {
      if (!lines[i].startsWith('EXIT_CODE:')) {
        jsonStr += lines[i] + '\n';
      }
    }
    const autopsy = JSON.parse(jsonStr.trim());
    
    // Get data from resurrected extension
    let manifest = null;
    let rules = [];
    let needsAgent = { required: false, reasons: [] };
    let backgroundCode = null;
    let seanceReports = [];
    
    if (existsSync(resurrectedPath)) {
      const manifestPath = join(resurrectedPath, 'manifest.json');
      if (existsSync(manifestPath)) {
        manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
      }
      
      const rulesPath = join(resurrectedPath, 'rules.json');
      if (existsSync(rulesPath)) {
        rules = JSON.parse(readFileSync(rulesPath, 'utf-8'));
      }
      
      const needsAgentPath = join(resurrectedPath, 'needs-agent.json');
      if (existsSync(needsAgentPath)) {
        needsAgent = JSON.parse(readFileSync(needsAgentPath, 'utf-8'));
      }
      
      // Original MV2 background source (first 60 lines of each listed script)
      const mv2Manifest = JSON.parse(readFileSync(join(specimensDir, name, 'manifest.json'), 'utf-8'));
      const bgScripts = mv2Manifest.background?.scripts || [];
      const parts = bgScripts.filter(f => existsSync(join(specimensDir, name, f))).map(f =>
        `// ${f}\n` + readFileSync(join(specimensDir, name, f), 'utf-8').split('\n').slice(0, 60).join('\n'));
      if (parts.length) {
        backgroundCode = parts.join('\n\n');
      }
      
      // Load seance reports
      const reportGlob = join(reportsDir, `${reportName}*seance.json`);
      try {
        const globResult = execSync(`ls ${reportGlob} 2>/dev/null`, { encoding: 'utf-8', cwd: rootDir }).trim();
        if (globResult) {
          const files = globResult.split('\n').filter(f => f);
          seanceReports = files.map(f => ({ fileName: f.split('/').pop(), ...JSON.parse(readFileSync(f, 'utf-8')) }));
        }
      } catch (e) {
        // No seance reports found
      }
    }
    
    output.push({
      name: autopsy.extensionName || name,
      version: autopsy.extensionVersion || '0.0.0',
      findings: autopsy.findings || [],
      manifest,
      rules,
      needsAgent,
      backgroundCode,
      seanceReports
    });
    
    console.log(`  ✓ ${name} processed`);
  } catch (e) {
    console.error(`  ✗ ${name} failed:`, e.message);
  }
}

// Write data.json
const dataPath = join(__dirname, '..', 'data.json');
writeFileSync(dataPath, JSON.stringify(output, null, 2));
console.log(`\n✓ Written ${dataPath}`);
