import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { FixtureScenario } from '../fixture-server.js';

export const pixelblockScenario: FixtureScenario = {
  hosts: ['mail.google.com', 'lh3.googleusercontent.com'],
  pages: [
    {
      path: '/mail/u/0/',
      content: `<html><body><h1>fake gmail</h1><img src="https://lh3.googleusercontent.com/proxy/track1.gif"><img src="https://lh3.googleusercontent.com/proxy/safe-img-pbza.gif"></body></html>`,
    },
  ],
  probes: [
    { url: 'https://lh3.googleusercontent.com/proxy/track1.gif', name: 'tracker pixel' },
    { url: 'https://lh3.googleusercontent.com/proxy/safe-img-pbza.gif', name: 'whitelisted image' },
  ],
};

export function firefoxShim(mv2ExtDir: string): { extDir: string; manifestPath: string } {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pixelblock-shim-'));
  const targetDir = path.join(tempDir, 'extension');

  try {
    // Copy the extension directory with recursive option
    fs.cpSync(mv2ExtDir, targetDir, { recursive: true });

    // Read and patch manifest
    const manifestPath = path.join(targetDir, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

    // Add the extra MV2 host permission Firefox needs
    if (!manifest.permissions) {
      manifest.permissions = [];
    }
    manifest.permissions.push('*://mail.google.com/*');

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

    return { extDir: targetDir, manifestPath };
  } catch (e) {
    // Clean up temp dir on error
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
    throw e;
  }
}
