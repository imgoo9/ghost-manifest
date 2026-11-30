import { describe, test, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseManifest } from '../../pipeline/manifest-parser';
import { discoverScripts } from '../../pipeline/script-discovery';

const testDir = path.join(__dirname, '__script_discovery_test__');

describe('discoverScripts', () => {
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  test('should discover background scripts', () => {
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      background: { scripts: ['bg.js', 'utils.js'] }
    }));
    fs.writeFileSync(path.join(testDir, 'bg.js'), 'console.log("bg");');
    fs.writeFileSync(path.join(testDir, 'utils.js'), 'console.log("utils");');

    const manifestData = parseManifest(testDir);
    const findings: any[] = [];
    const scripts = discoverScripts(testDir, manifestData, findings);

    expect(scripts).toContain('bg.js');
    expect(scripts).toContain('utils.js');
    expect(findings).toHaveLength(0);
  });

  test('should report missing background scripts', () => {
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      background: { scripts: ['bg.js', 'missing.js'] }
    }));
    fs.writeFileSync(path.join(testDir, 'bg.js'), 'console.log("bg");');

    const manifestData = parseManifest(testDir);
    const findings: any[] = [];
    const scripts = discoverScripts(testDir, manifestData, findings);

    expect(scripts).toContain('bg.js');
    expect(findings.find(f => f.ruleId === 'MISSING_SCRIPT')).toBeDefined();
  });

  test('should extract scripts from background page', () => {
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      background: { page: 'background.html' }
    }));
    fs.writeFileSync(path.join(testDir, 'background.html'), 
      '<script src="bg.js"></script><script src="utils.js"></script>');
    fs.writeFileSync(path.join(testDir, 'bg.js'), 'console.log("bg");');
    fs.writeFileSync(path.join(testDir, 'utils.js'), 'console.log("utils");');

    const manifestData = parseManifest(testDir);
    const findings: any[] = [];
    const scripts = discoverScripts(testDir, manifestData, findings);

    expect(scripts).toContain('bg.js');
    expect(scripts).toContain('utils.js');
  });

  test('should discover content scripts', () => {
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      content_scripts: [{ matches: ['<all_urls>'], js: ['cs.js'] }]
    }));
    fs.writeFileSync(path.join(testDir, 'cs.js'), 'console.log("cs");');

    const manifestData = parseManifest(testDir);
    const findings: any[] = [];
    const scripts = discoverScripts(testDir, manifestData, findings);

    expect(scripts).toContain('cs.js');
  });

  test('should deduplicate scripts', () => {
    fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      background: { scripts: ['shared.js'] },
      content_scripts: [{ matches: ['<all_urls>'], js: ['shared.js'] }]
    }));
    fs.writeFileSync(path.join(testDir, 'shared.js'), 'console.log("shared");');

    const manifestData = parseManifest(testDir);
    const findings: any[] = [];
    const scripts = discoverScripts(testDir, manifestData, findings);

    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toBe('shared.js');
  });
});