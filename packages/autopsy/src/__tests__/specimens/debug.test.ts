import { describe, test, expect } from 'vitest';
import * as fs from 'fs';
import path from 'path';

const PIXELBLOCK_PATH = path.resolve(__dirname, '../../../../../specimens/PixelBlock');

describe('debug', () => {
  test('PixelBlock listener metadata', async () => {
    const { parseScript } = await import('../../pipeline/ast-analyzer');
    const { detectWebRequestBlocking } = await import('../../rules/web-request-rules');
    
    const bgPath = path.join(PIXELBLOCK_PATH, 'bg.js');
    const content = fs.readFileSync(bgPath, 'utf-8');
    
    // Parse directly
    const findings: any[] = [];
    const ast = parseScript(PIXELBLOCK_PATH, 'bg.js', findings);
    
    // Run detection
    const ctx: any = {
      extensionRoot: PIXELBLOCK_PATH,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings: []
    };
    if (ast) {
      detectWebRequestBlocking(ctx, ast, 'bg.js');
      
      // Verify the listener is detected with correct metadata
      const webRequestFindings = ctx.findings.filter((f: any) => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER');
      expect(webRequestFindings.length).toBeGreaterThan(0);
      
      const listener = webRequestFindings[0];
      expect(listener.metadata.eventName).toBe('onBeforeSendHeaders');
      expect(listener.metadata.extraInfoSpec).toContain('blocking');
      expect(listener.metadata.returnBehaviors).toContain('cancel');
    }
  });
});
