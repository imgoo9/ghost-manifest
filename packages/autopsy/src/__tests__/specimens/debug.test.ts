import { describe, test, expect } from 'vitest';
import { analyzeExtension } from '../../index';

const PIXELBLOCK_PATH = './specimens/PixelBlock';

describe('debug', () => {
  test('debug', async () => {
    const { parseScript } = await import('../../pipeline/ast-analyzer');
    const { detectWebRequestBlocking } = await import('../../rules/web-request-rules');
    const * as fs from 'fs';
    const path = 'specimens/PixelBlock/bg.js';
    const content = fs.readFileSync('specimens/PixelBlock/bg.js', 'utf-8');
    console.log('=== BG.JS CONTENT ===');
    console.log(content);
    console.log('=== END BG.JS ===');
    
    // Parse directly
    const findings: any[] = [];
    const ast = parseScript('specimens/PixelBlock', 'bg.js', findings);
    console.log('Parse errors:', findings.filter(f => f.ruleId === 'PARSE_ERROR'));
    
    // Run detection
    const ctx: any = {
      extensionRoot: 'specimens/PixelBlock',
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings: []
    };
    if (ast) {
      detectWebRequestBlocking(ctx, ast, 'bg.js');
      console.log('Findings:', JSON.stringify(ctx.findings, null, 2));
    }
    expect(true).toBe(true);
  });
});
