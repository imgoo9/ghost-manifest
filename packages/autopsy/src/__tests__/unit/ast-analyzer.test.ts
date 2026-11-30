import { describe, test, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseScript } from '../../pipeline/ast-analyzer';

const testDir = path.join(__dirname, '__ast_analyzer_test__');

describe('parseScript', () => {
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  test('should parse valid JavaScript', () => {
    fs.writeFileSync(path.join(testDir, 'test.js'), `
      console.log("hello");
      function foo() { return 42; }
    `);

    const findings: any[] = [];
    const ast = parseScript(testDir, 'test.js', findings);

    expect(ast).not.toBeNull();
    expect(ast?.type).toBe('Program');
    expect(ast?.body.length).toBeGreaterThan(0);
    expect(findings).toHaveLength(0);
  });

  test('should report parse errors', () => {
    fs.writeFileSync(path.join(testDir, 'bad.js'), `
      function foo() { {
    `);

    const findings: any[] = [];
    const ast = parseScript(testDir, 'bad.js', findings);

    expect(ast).toBeNull();
    const finding = findings.find(f => f.ruleId === 'PARSE_ERROR');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
    expect(finding?.file).toBe('bad.js');
  });

  test('should report missing script', () => {
    const findings: any[] = [];
    const ast = parseScript(testDir, 'nonexistent.js', findings);

    expect(ast).toBeNull();
    const finding = findings.find(f => f.ruleId === 'MISSING_SCRIPT');
    expect(finding).toBeDefined();
  });

  test('should handle ES6+ syntax', () => {
    fs.writeFileSync(path.join(testDir, 'es6.js'), `
      const arr = [1, 2, 3];
      const doubled = arr.map(x => x * 2);
      class Foo { constructor() { } }
    `);

    const findings: any[] = [];
    const ast = parseScript(testDir, 'es6.js', findings);

    expect(ast).not.toBeNull();
    expect(findings).toHaveLength(0);
  });
});