import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from 'fs';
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

  it('should convert webRequest to declarativeNetRequestWithHostAccess', () => {
    const cliPath = resolve('./packages/resurrect/src/cli.ts');
    execSync(`npx tsx ${cliPath} "${specimenDir}" --out "${outputDir}"`, {
      stdio: 'inherit',
      cwd: './'
    });

    const manifest = JSON.parse(readFileSync(join(outputDir, 'manifest.json'), 'utf8'));
    
    // Check that host_permissions contains URL patterns
    expect(manifest.host_permissions).toContain('*://*.googleusercontent.com/proxy/*');
    
    // Check that webRequest permissions were converted to declarativeNetRequestWithHostAccess
    expect(manifest.permissions).toContain('declarativeNetRequestWithHostAccess');
  });

  it('should convert webRequestBlocking to declarativeNetRequest with 2 rules', () => {
    // First write proper autopsy.json with WEB_REQUEST_BLOCKING_LISTENER finding
    const autopsyPath = join(outputDir, 'autopsy.json');
    const autopsyData = {
      manifest_version: 2,
      findings: [
        {
          ruleId: 'WEB_REQUEST_BLOCKING_LISTENER',
          severity: 'fatal',
          file: 'bg.js',
          line: 1,
          snippet: 'chrome.webRequest.onBeforeSendHeaders.addListener...',
          explanation: 'webRequest blocking listener detected',
          fixRecipe: 'Convert to declarativeNetRequest',
          metadata: {
            eventName: 'onBeforeSendHeaders',
            urlPatterns: ['*://*.googleusercontent.com/proxy/*'],
            resourceTypes: ['image'],
            extraInfoSpec: ['blocking', 'requestHeaders'],
            returnBehaviors: ['cancel'],
            conditions: [
              { kind: 'resourceType', value: 'image' },
              { kind: 'urlNotContains', value: 'safe-img-pbza' },
              { kind: 'headerContains', header: 'referer', value: '//mail.google.com/' }
            ]
          }
        }
      ]
    };
    mkdirSync(outputDir, { recursive: true });
    writeFileSync(autopsyPath, JSON.stringify(autopsyData, null, 2) + '\n');

    // Run the resurrect command
    const cliPath = resolve('./packages/resurrect/src/cli.ts');
    execSync(`npx tsx ${cliPath} "${specimenDir}" --out "${outputDir}"`, {
      stdio: 'inherit',
      cwd: './'
    });

    // Check rules.json has 2 rules
    const rules = JSON.parse(readFileSync(join(outputDir, 'rules.json'), 'utf8'));
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.length).toBe(2);

    // Rule 1: allow safe-img-pbza (urlNotContains creates an allow rule)
    const safeRule = rules.find((r: any) => r.condition.urlFilter?.includes('safe-img-pbza'));
    expect(safeRule).toBeDefined();
    expect(safeRule.action.type).toBe('allow');

    // Rule 2: block ||googleusercontent.com/proxy/ with initiatorDomains mail.google.com
    const blockRule = rules.find((r: any) => r.condition.urlFilter?.includes('googleusercontent.com/proxy'));
    expect(blockRule).toBeDefined();
    expect(blockRule.action.type).toBe('block');
    expect(blockRule.condition.initiatorDomains).toContain('mail.google.com');

    // Check manifest has declarative_net_request.rule_resources
    const manifest = JSON.parse(readFileSync(join(outputDir, 'manifest.json'), 'utf8'));
    expect(manifest.declarative_net_request).toBeDefined();
    expect(manifest.declarative_net_request.rule_resources).toBeDefined();
    expect(manifest.declarative_net_request.rule_resources[0].path).toBe('rules.json');
    expect(manifest.permissions).toContain('declarativeNetRequestWithHostAccess');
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
