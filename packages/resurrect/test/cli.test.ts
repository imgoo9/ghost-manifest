import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { execSync } from 'child_process';

describe('resurrect CLI', () => {
  const tempDir = '/tmp/kiroween-test';
  const specimenDir = './specimens/PixelBlock';
  const outputDir = join(tempDir, 'PixelBlock-resurrected');

  beforeEach(() => {
    // Clean up temp directory before each test
    try {
      execSync(`rm -rf ${tempDir}`);
    } catch (err) {
      // Ignore if temp dir doesn't exist
    }
  });

  it('should copy specimen and create MV3 files', () => {
    // Run the resurrect command
    const cliPath = resolve('./packages/resurrect/src/cli.ts');
    execSync(`npx tsx ${cliPath} "${specimenDir}" --out "${outputDir}"`, {
      stdio: 'inherit',
      cwd: './'
    });

    // Check that output directory was created
    expect(existsSync(outputDir)).toBe(true);

    // Check that manifest.json was created with MV3
    const manifestPath = join(outputDir, 'manifest.json');
    expect(existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    expect(manifest.manifest_version).toBe(3);

    // Check that rules.json was created
    expect(existsSync(join(outputDir, 'rules.json'))).toBe(true);

    // Check that autopsy.json was created
    expect(existsSync(join(outputDir, 'autopsy.json'))).toBe(true);

    // Check that needs-agent.json was created
    expect(existsSync(join(outputDir, 'needs-agent.json'))).toBe(true);

    // Check that source files were copied
    expect(existsSync(join(outputDir, 'bg.js'))).toBe(true);
    expect(existsSync(join(outputDir, 'cs.js'))).toBe(true);
  });

  it('should split permissions and host_permissions', () => {
    const cliPath = resolve('./packages/resurrect/src/cli.ts');
    execSync(`npx tsx ${cliPath} "${specimenDir}" --out "${outputDir}"`, {
      stdio: 'inherit',
      cwd: './'
    });

    const manifest = JSON.parse(readFileSync(join(outputDir, 'manifest.json'), 'utf8'));
    
    // Check that host_permissions contains URL patterns
    expect(manifest.host_permissions).toContain('*://*.googleusercontent.com/proxy/*');
    
    // Check that webRequest permissions moved to permissions
    expect(manifest.permissions).toContain('webRequest');
    expect(manifest.permissions).toContain('webRequestBlocking');
  });

  it('should handle missing specimen directory', () => {
    const invalidSpecimen = '/nonexistent/specimen';
    const cliPath = resolve('./packages/resurrect/src/cli.ts');
    
    expect(() => {
      execSync(`npx tsx ${cliPath} "${invalidSpecimen}" --out "${outputDir}"`, {
        cwd: './'
      });
    }).toThrow();
  });
});
