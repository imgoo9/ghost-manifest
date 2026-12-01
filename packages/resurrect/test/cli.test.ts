import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from 'fs';
import { join, resolve } from 'path';
import { execSync } from 'child_process';

const REPO_ROOT = resolve(__dirname, '..', '..', '..');

describe('resurrect CLI', () => {
  const tempDir = '/tmp/kiroween-test';
  const specimenDir = join(REPO_ROOT, 'specimens/PixelBlock');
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
    const cliPath = join(REPO_ROOT, 'packages/resurrect/src/cli.ts');
    execSync(`npx tsx ${cliPath} "${specimenDir}" --out "${outputDir}"`, {
      stdio: 'inherit',
      cwd: REPO_ROOT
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
    const cliPath = join(REPO_ROOT, 'packages/resurrect/src/cli.ts');
    execSync(`npx tsx ${cliPath} "${specimenDir}" --out "${outputDir}"`, {
      stdio: 'inherit',
      cwd: REPO_ROOT
    });

    const manifest = JSON.parse(readFileSync(join(outputDir, 'manifest.json'), 'utf8'));
    
    // Check that host_permissions contains URL patterns
    expect(manifest.host_permissions).toContain('*://*.googleusercontent.com/proxy/*');
    
    // Check that webRequest permissions were converted to declarativeNetRequestWithHostAccess
    expect(manifest.permissions).toContain('declarativeNetRequestWithHostAccess');
  });

  it('should convert webRequestBlocking to declarativeNetRequest with rules from real autopsy', () => {
    // Run the resurrect command - this will run autopsy on the original specimen
    const cliPath = join(REPO_ROOT, 'packages/resurrect/src/cli.ts');
    execSync(`npx tsx ${cliPath} "${specimenDir}" --out "${outputDir}"`, {
      stdio: 'inherit',
      cwd: REPO_ROOT
    });

    // Check rules.json - real specimen now has 2 rules:
    // - Allow rule for safe-img-pbza (higher priority)
    // - Block rule for the proxy URL with referer domain match
    const rules = JSON.parse(readFileSync(join(outputDir, 'rules.json'), 'utf8'));
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.length).toBe(2);

    // Rule 1: allow with urlFilter for safe-img-pbza (higher priority due to urlNotContains)
    const allowRule = rules[0];
    expect(allowRule.action.type).toBe('allow');
    expect(allowRule.condition.urlFilter).toContain('safe-img-pbza');

    // Rule 2: block ||googleusercontent.com/proxy/ with image resourceType and referer domain
    const blockRule = rules[1];
    expect(blockRule.action.type).toBe('block');
    expect(blockRule.condition.resourceTypes).toContain('image');
    expect(blockRule.condition.urlFilter).toBe('||googleusercontent.com/proxy/');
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
    const cliPath = join(REPO_ROOT, 'packages/resurrect/src/cli.ts');
    
    expect(() => {
      execSync(`npx tsx ${cliPath} "${invalidSpecimen}" --out "${outputDir}"`, {
        cwd: REPO_ROOT
      });
    }).toThrow();
  });

  it('should run autopsy on original specimen even when output contains PORT_NOTES.md and empty autopsy.json', () => {
    // Create output dir with PORT_NOTES.md and empty autopsy (no findings)
    mkdirSync(outputDir, { recursive: true });
    writeFileSync(join(outputDir, 'PORT_NOTES.md'), '# Port Notes');
    writeFileSync(join(outputDir, 'autopsy.json'), JSON.stringify({ manifest_version: 2, issues: [] }, null, 2) + '\n');

    // Run the resurrect command
    const cliPath = join(REPO_ROOT, 'packages/resurrect/src/cli.ts');
    execSync(`npx tsx ${cliPath} "${specimenDir}" --out "${outputDir}"`, {
      stdio: 'inherit',
      cwd: REPO_ROOT
    });

    // Verify autopsy.json was regenerated with actual findings from original specimen
    const autopsyData = JSON.parse(readFileSync(join(outputDir, 'autopsy.json'), 'utf8'));
    expect(autopsyData.issues).toBeDefined();
    expect(autopsyData.issues.length).toBeGreaterThan(0);

    // Verify rules.json has rules from real specimen (1 rule, no urlNotContains)
    const rules = JSON.parse(readFileSync(join(outputDir, 'rules.json'), 'utf8'));
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.length).toBe(2);
    expect(rules.map((r: any) => r.action.type)).toEqual(['allow', 'block']);
  });
});
