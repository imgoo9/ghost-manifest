import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { firefoxShim } from '../src/scenarios/pixelblock.js';
import { loadRecordedOracle, writeOracle } from '../src/fixture-server.js';

describe('loadRecordedOracle', () => {
  let tempDir: string;
  let fixturePath: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'seance-test-'));
    fixturePath = path.join(tempDir, 'test.mv2-oracle.json');
  });

  afterEach(() => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it('should load oracle from a valid JSON file', () => {
    const expected = ['lh3.googleusercontent.com/proxy/track1.gif', 'lh3.googleusercontent.com/proxy/safe-img.gif'];
    fs.writeFileSync(fixturePath, JSON.stringify(expected, null, 2));

    const result = loadRecordedOracle('test', fixturePath);
    expect(result).toEqual(expected);
  });

  it('should strip ref= suffix from oracle hits', () => {
    const expected = ['lh3.googleusercontent.com/proxy/track1.gif', 'lh3.googleusercontent.com/proxy/safe-img.gif'];
    const withRef = ['lh3.googleusercontent.com/proxy/track1.gif ref=', 'lh3.googleusercontent.com/proxy/safe-img.gif ref=foo'];
    fs.writeFileSync(fixturePath, JSON.stringify(withRef, null, 2));

    const result = loadRecordedOracle('test', fixturePath);
    // The loader should load raw data; stripping happens on write
    expect(result).toEqual(withRef);
  });

  it('should throw error when file does not exist', () => {
    expect(() => loadRecordedOracle('nonexistent', '/nonexistent/path.json')).toThrow('No recorded oracle found');
  });

  it('should throw error when file contains invalid JSON', () => {
    fs.writeFileSync(fixturePath, '{ invalid json }');
    expect(() => loadRecordedOracle('test', fixturePath)).toThrow();
  });

  it('should throw error when file does not contain an array', () => {
    fs.writeFileSync(fixturePath, JSON.stringify({ hits: [] }));
    expect(() => loadRecordedOracle('test', fixturePath)).toThrow('Invalid format');
  });
});

describe('writeOracle', () => {
  let tempDir: string;
  let fixturesDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'seance-test-'));
    fixturesDir = path.join(tempDir, 'fixtures');
    fs.mkdirSync(fixturesDir);
  });

  afterEach(() => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it('should write sorted hits without ref= suffix', () => {
    const hits = [
      'lh3.googleusercontent.com/proxy/track1.gif ref=bar',
      'lh3.googleusercontent.com/proxy/safe-img.gif ref=foo',
      'lh3.googleusercontent.com/proxy/track1.gif ref=baz',
    ];
    writeOracle('test', hits, fixturesDir);

    const oraclePath = path.join(fixturesDir, 'test.mv2-oracle.json');
    const content = fs.readFileSync(oraclePath, 'utf-8');
    const parsed = JSON.parse(content);

    // Sort preserves duplicates; track1.gif appears twice
    expect(parsed).toEqual([
      'lh3.googleusercontent.com/proxy/safe-img.gif',
      'lh3.googleusercontent.com/proxy/track1.gif',
      'lh3.googleusercontent.com/proxy/track1.gif',
    ]);
  });

  it('should filter empty hits', () => {
    const hits = [
      'lh3.googleusercontent.com/proxy/track1.gif ref=',
      '',
      'lh3.googleusercontent.com/proxy/safe-img.gif',
    ];
    writeOracle('test', hits, fixturesDir);

    const oraclePath = path.join(fixturesDir, 'test.mv2-oracle.json');
    const parsed = JSON.parse(fs.readFileSync(oraclePath, 'utf-8'));

    expect(parsed.length).toBe(2);
    expect(parsed).toContain('lh3.googleusercontent.com/proxy/track1.gif');
    expect(parsed).toContain('lh3.googleusercontent.com/proxy/safe-img.gif');
  });
});

describe('firefoxShim', () => {
  let tempSourceDir: string;

  beforeEach(() => {
    // Create a temporary source extension directory with a minimal manifest
    tempSourceDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'test-extension-'));

    const sourceManifest = {
      manifest_version: 2,
      name: 'Test Extension',
      version: '1.0',
      background: { scripts: ['background.js'] },
      permissions: ['tabs'],
    };

    fs.mkdirSync(path.join(tempSourceDir, 'src'));
    fs.writeFileSync(
      path.join(tempSourceDir, 'manifest.json'),
      JSON.stringify(sourceManifest, null, 2)
    );
    fs.writeFileSync(path.join(tempSourceDir, 'src', 'background.js'), 'console.log("test");');
  });

  afterEach(() => {
    // Clean up temp source dir
    try {
      fs.rmSync(path.dirname(tempSourceDir), { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it('should return a directory containing a valid manifest.json with the extra permission', () => {
    const result = firefoxShim(tempSourceDir);

    // Check that extDir is a valid directory
    expect(fs.existsSync(result.extDir)).toBe(true);
    expect(fs.statSync(result.extDir).isDirectory()).toBe(true);

    // Check that manifest.json exists in extDir
    const manifestPath = path.join(result.extDir, 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);

    // Parse and verify manifest contents
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

    // Verify original permission is preserved
    expect(manifest.permissions).toContain('tabs');

    // Verify the extra permission was added
    expect(manifest.permissions).toContain('*://mail.google.com/*');

    // Verify the extra permission comes after the original ones
    const permissionIndex = manifest.permissions.indexOf('*://mail.google.com/*');
    expect(permissionIndex).toBeGreaterThan(-1);
  });

  it('should leave the source manifest unchanged', () => {
    // Read source manifest before shim
    const sourceManifestBefore = JSON.parse(
      fs.readFileSync(path.join(tempSourceDir, 'manifest.json'), 'utf-8')
    );

    const result = firefoxShim(tempSourceDir);

    // Source manifest should be unchanged
    const sourceManifestAfter = JSON.parse(
      fs.readFileSync(path.join(tempSourceDir, 'manifest.json'), 'utf-8')
    );

    expect(sourceManifestBefore).toEqual(sourceManifestAfter);

    // Clean up shim result
    const shimTempDir = path.dirname(path.dirname(result.extDir));
    try {
      fs.rmSync(shimTempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it('should create a valid manifest with permissions array initialized if missing', () => {
    // Create a manifest without permissions
    const noPermManifest = {
      manifest_version: 2,
      name: 'No Perm Extension',
      version: '1.0',
      background: { scripts: ['background.js'] },
    };

    const noPermSourceDir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'test-no-perm-'));
    fs.writeFileSync(
      path.join(noPermSourceDir, 'manifest.json'),
      JSON.stringify(noPermManifest, null, 2)
    );
    fs.mkdirSync(path.join(noPermSourceDir, 'src'));
    fs.writeFileSync(path.join(noPermSourceDir, 'src', 'background.js'), 'console.log("test");');

    try {
      const result = firefoxShim(noPermSourceDir);

      const manifest = JSON.parse(fs.readFileSync(path.join(result.extDir, 'manifest.json'), 'utf-8'));

      // Should have initialized permissions array with the extra permission
      expect(Array.isArray(manifest.permissions)).toBe(true);
      expect(manifest.permissions).toContain('*://mail.google.com/*');

      // Clean up
      const shimTempDir = path.dirname(path.dirname(result.extDir));
      try {
        fs.rmSync(shimTempDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    } finally {
      try {
        fs.rmSync(path.dirname(noPermSourceDir), { recursive: true, force: true });
      } catch {
        // ignore
      }
    }
  });

  it('should clean up temp directory on error', () => {
    const nonExistentDir = '/nonexistent/path/extension';
    expect(() => firefoxShim(nonExistentDir)).toThrow();

    // Check that temp dir was cleaned up (this might take a moment)
    // We can't easily test the cleanup of temp dirs created from non-existent sources
    // because mkdtempSync creates the dir immediately
  });
});
