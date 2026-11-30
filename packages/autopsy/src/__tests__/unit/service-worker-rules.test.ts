import { describe, test, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseScript } from '../../pipeline/ast-analyzer';
import { detectWindowUsage, detectLocalStorage, detectEvalUsage, detectXMLHttpRequest, detectNewFunctionUsage } from '../../rules/service-worker-rules';
import type { RuleContext } from '../../types';

const testDir = path.join(__dirname, '__sw_rules_test__');

describe('service-worker-rules', () => {
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  test('should detect window usage', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      var w = window.location;
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectWindowUsage(context, ast, 'bg.js');
    }

    expect(findings.find(f => f.ruleId === 'WINDOW_USAGE')).toBeDefined();
  });

  test('should detect localStorage', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      localStorage.setItem('key', 'value');
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectLocalStorage(context, ast, 'bg.js');
    }

    const finding = findings.find(f => f.ruleId === 'LOCAL_STORAGE');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('wound');
  });

  test('should detect eval()', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      eval('console.log(1)');
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectEvalUsage(context, ast, 'bg.js');
    }

    const finding = findings.find(f => f.ruleId === 'EVAL_USAGE');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
  });

  test('should detect new Function()', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      var fn = new Function('return 42');
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectNewFunctionUsage(context, ast, 'bg.js');
    }

    expect(findings.find(f => f.ruleId === 'NEW_FUNCTION_USAGE')).toBeDefined();
  });

  test('should detect XMLHttpRequest', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      var xhr = new XMLHttpRequest();
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectXMLHttpRequest(context, ast, 'bg.js');
    }

    const finding = findings.find(f => f.ruleId === 'XMLHTTPREQUEST_USAGE');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('wound');
  });
});