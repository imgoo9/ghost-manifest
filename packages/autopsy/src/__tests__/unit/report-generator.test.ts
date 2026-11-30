import { describe, test, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { generateReport, formatSummary } from '../../pipeline/report-generator';
import type { RuleContext } from '../../types';

const testDir = path.join(__dirname, '__report_test__');

describe('generateReport', () => {
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  test('should generate report with summary', () => {
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test Ext', version: '1.0.0', permissions: [] },
      findings: [
        {
          ruleId: 'MANIFEST_VERSION',
          severity: 'fatal',
          file: 'manifest.json',
          line: 1,
          snippet: '"manifest_version": 2',
          explanation: 'MV2 not supported',
          fixRecipe: 'Migrate to MV3'
        },
        {
          ruleId: 'BROWSER_ACTION',
          severity: 'wound',
          file: 'manifest.json',
          line: 1,
          snippet: '"browser_action": {}',
          explanation: 'Use action instead',
          fixRecipe: 'Use action API'
        }
      ]
    };

    const report = generateReport(context);

    expect(report.extensionName).toBe('Test Ext');
    expect(report.extensionVersion).toBe('1.0.0');
    expect(report.findings).toHaveLength(2);
    expect(report.summary.total).toBe(2);
    expect(report.summary.fatal).toBe(1);
    expect(report.summary.wound).toBe(1);
  });

  test('should deduplicate findings', () => {
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings: [
        { ruleId: 'MANIFEST_VERSION', severity: 'fatal', file: 'manifest.json', line: 1, snippet: '', explanation: '', fixRecipe: '' },
        { ruleId: 'MANIFEST_VERSION', severity: 'fatal', file: 'manifest.json', line: 1, snippet: '', explanation: '', fixRecipe: '' }
      ]
    };

    const report = generateReport(context);
    expect(report.findings).toHaveLength(1);
  });

  test('should sort findings by file and line', () => {
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings: [
        { ruleId: 'A', severity: 'wound', file: 'manifest.json', line: 10, snippet: '', explanation: '', fixRecipe: '' },
        { ruleId: 'B', severity: 'wound', file: 'manifest.json', line: 1, snippet: '', explanation: '', fixRecipe: '' },
        { ruleId: 'C', severity: 'wound', file: 'manifest.json', line: 5, snippet: '', explanation: '', fixRecipe: '' }
      ]
    };

    const report = generateReport(context);
    expect(report.findings[0].line).toBe(1);
    expect(report.findings[1].line).toBe(5);
    expect(report.findings[2].line).toBe(10);
  });
});

describe('formatSummary', () => {
  test('should format summary correctly', () => {
    const report = {
      extensionName: 'Test Ext',
      extensionVersion: '1.0.0',
      findings: [
        { ruleId: 'MANIFEST_VERSION', severity: 'fatal', file: 'manifest.json', line: 1, snippet: '', explanation: 'MV2', fixRecipe: '' }
      ],
      summary: { total: 1, fatal: 1, wound: 0, scar: 0 }
    };

    const output = formatSummary(report);
    expect(output).toContain('Test Ext v1.0.0');
    expect(output).toContain('Fatal: 1');
  });
});