import { describe, test, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseManifest } from '../../pipeline/manifest-parser';
import { applyManifestRules } from '../../rules/manifest-rules';
import type { RuleContext } from '../../types';

const testDir = path.join(__dirname, '__manifest_rules_test__');

function createContext(manifest: any): RuleContext {
  fs.writeFileSync(path.join(testDir, 'manifest.json'), JSON.stringify(manifest));
  const manifestData = parseManifest(testDir);
  return {
    extensionRoot: testDir,
    manifestData,
    findings: []
  };
}

describe('applyManifestRules', () => {
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  test('should detect MANIFEST_VERSION for MV2', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0'
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'MANIFEST_VERSION')).toBeDefined();
  });

  test('should not detect MANIFEST_VERSION for MV3', () => {
    const context = createContext({
      manifest_version: 3,
      name: 'Test',
      version: '1.0'
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'MANIFEST_VERSION')).toBeUndefined();
  });

  test('should detect BACKGROUND_SCRIPTS', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      background: { scripts: ['bg.js', 'utils.js'] }
    });
    applyManifestRules(context);
    const finding = context.findings.find(f => f.ruleId === 'BACKGROUND_SCRIPTS');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
  });

  test('should detect BACKGROUND_PERSISTENT', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      background: { scripts: ['bg.js'], persistent: true }
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'BACKGROUND_PERSISTENT')).toBeDefined();
  });

  test('should detect BROWSER_ACTION', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      browser_action: { default_popup: 'popup.html' }
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'BROWSER_ACTION')).toBeDefined();
  });

  test('should detect PAGE_ACTION', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      page_action: { default_popup: 'popup.html' }
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'PAGE_ACTION')).toBeDefined();
  });

  test('should detect WEB_REQUEST_BLOCKING', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      permissions: ['webRequest', 'webRequestBlocking']
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING')).toBeDefined();
  });

  test('should detect HOST_PERMISSIONS', () => {
    const context = createContext({
      manifest_version: 3,
      name: 'Test',
      version: '1.0',
      host_permissions: ['*://*.example.com/*']
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'HOST_PERMISSIONS')).toBeDefined();
  });

  test('should detect CSP_STRING_FORMAT', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      content_security_policy: "script-src 'self'"
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'CSP_STRING_FORMAT')).toBeDefined();
  });

  test('should detect CSP_UNSAFE_EVAL', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      content_security_policy: "script-src 'self' 'unsafe-eval'"
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'CSP_UNSAFE_EVAL')).toBeDefined();
  });

  test('should detect WEB_ACCESSIBLE_RESOURCES_ARRAY', () => {
    const context = createContext({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      web_accessible_resources: ['images/*.png']
    });
    applyManifestRules(context);
    expect(context.findings.find(f => f.ruleId === 'WEB_ACCESSIBLE_RESOURCES_ARRAY')).toBeDefined();
  });
});