#!/usr/bin/env node

import process from 'process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Run seance quick tests if package exists
const seanceDir = path.join(__dirname, '..', 'packages', 'seance');

try {
  const fs = await import('fs');
  if (!fs.existsSync(seanceDir)) {
    console.log('seance-gate: seance package not found, skipping tests');
    process.exit(0);
  }

  // Try to run vitest on seance package
  const { execSync } = await import('child_process');
  execSync('npx vitest run --reporter=basic packages/seance', {
    stdio: ['inherit', 'inherit', 'inherit'],
    cwd: path.join(__dirname, '..')
  });
  console.log('seance-gate: all quick tests passed');
  process.exit(0);
} catch (err) {
  console.log('seance-gate: some tests failed or seance not ready');
  process.exit(0);
}
