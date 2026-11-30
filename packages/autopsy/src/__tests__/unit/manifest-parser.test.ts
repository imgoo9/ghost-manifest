import { describe, test, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseManifest } from '../../pipeline/manifest-parser';

const testDir = path.join(__dirname, '__manifest_test__');

describe('parseManifest', () => {
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  test('should parse valid MV2 manifest', () => {
    const manifest = {
      manifest_version: 2,
      name: 'Test Extension',
      version: '1.0.0',
      permissions: ['tabs', 'webRequest', 'webRequestBlocking'],
      background: {
        scripts: ['bg.js'],
        persistent: true
      },
      browser_action: {
        default_popup: 'popup.html'
      }
    };
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify(manifest));

    const result = parseManifest(testDir);

    expect(result.manifestVersion).toBe(2);
    expect(result.name).toBe('Test Extension');
    expect(result.version).toBe('1.0.0');
    expect(result.permissions).toContain('webRequest');
    expect(result.permissions).toContain('webRequestBlocking');
    expect(result.background?.scripts).toEqual(['bg.js']);
    expect(result.background?.persistent).toBe(true);
    expect(result.browserAction).toBeDefined();
  });

  test('should parse valid MV3 manifest', () => {
    const manifest = {
      manifest_version: 3,
      name: 'MV3 Extension',
      version: '2.0.0',
      permissions: ['tabs'],
      host_permissions: ['*://*.example.com/*'],
      background: {
        service_worker: 'sw.js',
        type: 'module'
      },
      action: {
        default_popup: 'popup.html'
      },
      content_security_policy: {
        extension_pages: "script-src 'self'"
      }
    };
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify(manifest));

    const result = parseManifest(testDir);

    expect(result.manifestVersion).toBe(3);
    expect(result.background?.serviceWorker).toBe('sw.js');
    expect(result.background?.type).toBe('module');
    expect(result.hostPermissions).toContain('*://*.example.com/*');
    expect(result.action).toBeDefined();
  });

  test('should throw when manifest.json missing', () => {
    expect(() => parseManifest(testDir)).toThrow('manifest.json not found');
  });

  test('should throw on invalid JSON', () => {
    fs.writeFileSync(path.join(testDir, 'manifest.json'), '{ invalid json }');
    expect(() => parseManifest(testDir)).toThrow('Failed to parse manifest.json');
  });

  test('should throw when manifest_version missing', () => {
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify({ name: 'Test' }));
    expect(() => parseManifest(testDir)).toThrow('missing required field: manifest_version');
  });

  test('should handle missing optional fields', () => {
    const manifest = {
      manifest_version: 3,
      name: 'Minimal',
      version: '1.0'
    };
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify(manifest));

    const result = parseManifest(testDir);

    expect(result.manifestVersion).toBe(3);
    expect(result.name).toBe('Minimal');
    expect(result.version).toBe('1.0');
    expect(result.permissions).toEqual([]);
    expect(result.background).toBeUndefined();
  });

  test('should parse content scripts', () => {
    const manifest = {
      manifest_version: 3,
      name: 'Content Scripts Test',
      version: '1.0',
      content_scripts: [
        { matches: ['*://*.example.com/*'], js: ['cs.js'], css: ['style.css'] }
      ]
    };
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify(manifest));

    const result = parseManifest(testDir);

    expect(result.contentScripts).toHaveLength(1);
    expect(result.contentScripts?.[0].js).toEqual(['cs.js']);
  });

  test('should handle pageAction for MV2', () => {
    const manifest = {
      manifest_version: 2,
      name: 'Page Action Test',
      version: '1.0',
      page_action: {
        default_popup: 'popup.html'
      }
    };
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify(manifest));

    const result = parseManifest(testDir);

    expect(result.pageAction).toBeDefined();
  });

  test('should handle background.page for MV2', () => {
    const manifest = {
      manifest_version: 2,
      name: 'Background Page Test',
      version: '1.0',
      background: {
        page: 'background.html'
      }
    };
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify(manifest));

    const result = parseManifest(testDir);

    expect(result.background?.page).toBe('background.html');
  });

  test('should handle string CSP for MV2', () => {
    const manifest = {
      manifest_version: 2,
      name: 'CSP Test',
      version: '1.0',
      content_security_policy: "script-src 'self' 'unsafe-eval'"
    };
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify(manifest));

    const result = parseManifest(testDir);

    expect(result.contentSecurityPolicy).toBe("script-src 'self' 'unsafe-eval'");
  });
});