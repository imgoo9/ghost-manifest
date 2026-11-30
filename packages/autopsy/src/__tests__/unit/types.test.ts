import { describe, test, expect } from 'vitest';
import type {
  Severity,
  Finding,
  AutopsyReport,
  ManifestData,
  RuleContext,
  RuleDetector,
  RuleDefinition
} from '../types';

describe('types', () => {
  describe('Severity', () => {
    test('should accept valid severity values', () => {
      const severities: Severity[] = ['fatal', 'wound', 'scar'];
      expect(severities).toEqual(['fatal', 'wound', 'scar']);
    });
  });

  describe('Finding', () => {
    test('should create a finding with required fields', () => {
      const finding: Finding = {
        ruleId: 'TEST_RULE',
        severity: 'fatal',
        file: 'test.js',
        line: 42,
        snippet: 'console.log("test");',
        explanation: 'This is a test finding',
        fixRecipe: 'Use console.error instead'
      };
      
      expect(finding.ruleId).toBe('TEST_RULE');
      expect(finding.severity).toBe('fatal');
      expect(finding.file).toBe('test.js');
      expect(finding.line).toBe(42);
      expect(finding.snippet).toBe('console.log("test");');
      expect(finding.explanation).toBe('This is a test finding');
      expect(finding.fixRecipe).toBe('Use console.error instead');
    });

    test('should allow optional metadata', () => {
      const finding: Finding = {
        ruleId: 'TEST_RULE',
        severity: 'wound',
        file: 'test.js',
        line: 10,
        snippet: 'chrome.webRequest...',
        explanation: 'Test',
        fixRecipe: 'Fix',
        metadata: {
          apiName: 'testApi',
          occurrences: 5
        }
      };
      
      expect(finding.metadata).toBeDefined();
      expect(finding.metadata?.apiName).toBe('testApi');
      expect(finding.metadata?.occurrences).toBe(5);
    });
  });

  describe('AutopsyReport', () => {
    test('should create a complete report', () => {
      const findings: Finding[] = [
        {
          ruleId: 'RULE_1',
          severity: 'fatal',
          file: 'bg.js',
          line: 1,
          snippet: 'code',
          explanation: 'Explanation',
          fixRecipe: 'Fix'
        },
        {
          ruleId: 'RULE_2',
          severity: 'wound',
          file: 'cs.js',
          line: 2,
          snippet: 'code',
          explanation: 'Explanation',
          fixRecipe: 'Fix'
        }
      ];
      
      const report: AutopsyReport = {
        extensionName: 'Test Extension',
        extensionVersion: '1.0.0',
        findings,
        summary: {
          total: 2,
          fatal: 1,
          wound: 1,
          scar: 0
        }
      };
      
      expect(report.extensionName).toBe('Test Extension');
      expect(report.extensionVersion).toBe('1.0.0');
      expect(report.findings).toHaveLength(2);
      expect(report.summary.total).toBe(2);
      expect(report.summary.fatal).toBe(1);
      expect(report.summary.wound).toBe(1);
      expect(report.summary.scar).toBe(0);
    });

    test('should handle empty findings', () => {
      const report: AutopsyReport = {
        extensionName: 'Clean Extension',
        extensionVersion: '2.0.0',
        findings: [],
        summary: {
          total: 0,
          fatal: 0,
          wound: 0,
          scar: 0
        }
      };
      
      expect(report.findings).toHaveLength(0);
      expect(report.summary.total).toBe(0);
    });
  });

  describe('ManifestData', () => {
    test('should create minimal manifest data', () => {
      const manifest: ManifestData = {
        manifestVersion: 2,
        name: 'Test Extension',
        version: '1.0.0',
        permissions: ['storage']
      };
      
      expect(manifest.manifestVersion).toBe(2);
      expect(manifest.name).toBe('Test Extension');
      expect(manifest.version).toBe('1.0.0');
      expect(manifest.permissions).toEqual(['storage']);
    });

    test('should support background scripts', () => {
      const manifest: ManifestData = {
        manifestVersion: 2,
        name: 'Test Extension',
        version: '1.0.0',
        permissions: [],
        background: {
          scripts: ['bg.js'],
          persistent: true
        }
      };
      
      expect(manifest.background).toBeDefined();
      expect(manifest.background?.scripts).toEqual(['bg.js']);
      expect(manifest.background?.persistent).toBe(true);
    });

    test('should support content scripts', () => {
      const manifest: ManifestData = {
        manifestVersion: 2,
        name: 'Test Extension',
        version: '1.0.0',
        permissions: [],
        contentScripts: [
          {
            matches: ['<all_urls>'],
            js: ['cs.js']
          }
        ]
      };
      
      expect(manifest.contentScripts).toBeDefined();
      expect(manifest.contentScripts).toHaveLength(1);
      expect(manifest.contentScripts?.[0].matches).toEqual(['<all_urls>']);
      expect(manifest.contentScripts?.[0].js).toEqual(['cs.js']);
    });
  });

  describe('RuleContext', () => {
    test('should create valid rule context', () => {
      const findings: Finding[] = [];
      const manifest: ManifestData = {
        manifestVersion: 2,
        name: 'Test',
        version: '1.0.0',
        permissions: []
      };
      
      const context: RuleContext = {
        extensionRoot: '/path/to/extension',
        manifestData: manifest,
        findings
      };
      
      expect(context.extensionRoot).toBe('/path/to/extension');
      expect(context.manifestData).toBe(manifest);
      expect(context.findings).toBe(findings);
    });

    test('should allow adding findings to context', () => {
      const context: RuleContext = {
        extensionRoot: '/path/to/extension',
        manifestData: {
          manifestVersion: 2,
          name: 'Test',
          version: '1.0.0',
          permissions: []
        },
        findings: []
      };
      
      const newFinding: Finding = {
        ruleId: 'NEW_RULE',
        severity: 'fatal',
        file: 'test.js',
        line: 1,
        snippet: 'code',
        explanation: 'New finding',
        fixRecipe: 'Fix it'
      };
      
      context.findings.push(newFinding);
      expect(context.findings).toHaveLength(1);
    });
  });

  describe('RuleDefinition', () => {
    test('should create valid rule definition', () => {
      const mockDetector: RuleDetector = (context, ast, filePath) => {
        // Mock implementation
      };
      
      const rule: RuleDefinition = {
        id: 'TEST_RULE',
        severity: 'fatal',
        detector: mockDetector,
        scope: 'script'
      };
      
      expect(rule.id).toBe('TEST_RULE');
      expect(rule.severity).toBe('fatal');
      expect(rule.detector).toBe(mockDetector);
      expect(rule.scope).toBe('script');
    });

    test('should support manifest scope', () => {
      const mockDetector: RuleDetector = (context) => {
        // Mock implementation
      };
      
      const rule: RuleDefinition = {
        id: 'MANIFEST_RULE',
        severity: 'wound',
        detector: mockDetector,
        scope: 'manifest'
      };
      
      expect(rule.scope).toBe('manifest');
    });
  });

  describe('RuleDetector type', () => {
    test('should accept detector with all parameters', () => {
      const detector: RuleDetector = (context, ast, filePath) => {
        expect(context).toBeDefined();
        expect(ast).toBeDefined();
        expect(filePath).toBeDefined();
      };
      
      // Call with all parameters
      const context: RuleContext = {
        extensionRoot: '',
        manifestData: {
          manifestVersion: 2,
          name: '',
          version: '',
          permissions: []
        },
        findings: []
      };
      
      detector(context, {}, 'test.js');
    });

    test('should accept detector with minimal parameters', () => {
      const detector: RuleDetector = (context) => {
        expect(context).toBeDefined();
      };
      
      const context: RuleContext = {
        extensionRoot: '',
        manifestData: {
          manifestVersion: 2,
          name: '',
          version: '',
          permissions: []
        },
        findings: []
      };
      
      detector(context);
    });
  });
});
