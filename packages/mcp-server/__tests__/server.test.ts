import { describe, it, expect, beforeEach } from 'vitest';
import { handleAutopsy, handleResurrect, handleListMv3Rules, toolHandlers, REPO_ROOT } from '../src/server.js';
import { resolve, join } from 'path';
import { promises as fs } from 'fs';

const PIXELBLOCK_PATH = resolve(REPO_ROOT, 'specimens', 'PixelBlock');

describe('MCP Server Tools', () => {
  describe('REPO_ROOT', () => {
    it('should point to the repository root', async () => {
      const pkgPath = join(REPO_ROOT, 'package.json');
      const pkg = JSON.parse(await fs.readFile(pkgPath, 'utf-8'));
      expect(pkg.name).toBe('ghost-manifest');
    });
  });

  describe('handleListMv3Rules', () => {
    it('should return non-empty mv3-rules.md content', async () => {
      const result = await handleListMv3Rules();
      expect(result.content).toBeDefined();
      expect(result.content.length).toBeGreaterThan(0);
      expect(typeof result.content).toBe('string');
    });
  });

  describe('handleAutopsy', () => {
    it('should detect webRequestBlocking in PixelBlock', async () => {
      const result = await handleAutopsy(PIXELBLOCK_PATH);
      
      expect(result).toHaveProperty('report');
      expect(result).toHaveProperty('summary');
      expect(result.report.findings).toBeDefined();
      
      // Check for WEB_REQUEST_BLOCKING_LISTENER finding
      const webRequestFindings = result.report.findings.filter((f: any) => 
        f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER'
      );
      
      expect(webRequestFindings.length).toBeGreaterThan(0);
    }, 10000);
  });

  describe('handleResurrect', () => {
    it('should reject writing to specimens/', async () => {
      const specimenPath = resolve(REPO_ROOT, 'specimens', 'PixelBlock');
      
      await expect(
        handleResurrect(specimenPath, 'specimens/resurrected')
      ).rejects.toThrow(/specimens/);
    }, 5000);
  });
});
