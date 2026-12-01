#!/usr/bin/env node

import process from 'process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Read hook JSON from stdin
let hookData;
try {
  const input = fs.readFileSync(0, 'utf8');
  hookData = JSON.parse(input);
} catch (err) {
  console.error('guard-specimens: Failed to parse stdin as JSON');
  process.exit(1);
}

// Extract target path from hook data
// The hook JSON contains tool use info with target path
let targetPath;
try {
  if (hookData.toolUse && hookData.toolUse.input) {
    const input = hookData.toolUse.input;
    // Check for path property in various possible structures
    targetPath = input.path || input.target || input.filePath || input.file || input.uri;
  }
} catch (err) {
  // Ignore parsing errors
}

if (!targetPath) {
  // If we can't determine the path, allow the operation (safe default)
  process.exit(0);
}

// Normalize path and check if under specimens/
const specimensDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'specimens') + '/';
const normalizedTarget = targetPath.startsWith('/') ? targetPath : process.cwd() + '/' + targetPath;

if (normalizedTarget.startsWith(specimensDir)) {
  console.error('guard-specimens: denied write to specimens/ directory (corpses are read-only)');
  process.exit(2);
}

process.exit(0);
