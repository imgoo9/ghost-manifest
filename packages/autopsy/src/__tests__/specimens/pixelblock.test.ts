import { describe, test, expect } from 'vitest';
import { analyzeExtension } from '../../index';

const PIXELBLOCK_PATH = './specimens/PixelBlock';

describe('PixelBlock specimen', () => {
  test('should detect MANIFEST_VERSION', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'MANIFEST_VERSION');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
  });

  test('should detect BACKGROUND_SCRIPTS', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'BACKGROUND_SCRIPTS');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
    expect(finding?.explanation).toContain('bg.js');
  });

  test('should detect BACKGROUND_PERSISTENT', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'BACKGROUND_PERSISTENT');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('wound');
  });

  test('should detect WEB_REQUEST_BLOCKING permission', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
  });

  test('should detect WEB_REQUEST_BLOCKING_LISTENER in bg.js', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER' && f.file === 'bg.js');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
    expect(finding?.metadata?.eventName).toBe('onBeforeSendHeaders');
    expect(finding?.metadata?.urlPatterns).toContain('*://*.googleusercontent.com/proxy/*');
    expect(finding?.metadata?.extraInfoSpec).toContain('blocking');
  });

  test('should detect cancel behavior in listener', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER');
    expect(finding?.metadata?.returnBehaviors).toContain('cancel');
  });

  test('should detect type conditions', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER');
    expect(finding?.metadata?.conditions).toBeDefined();
    expect(Array.isArray(finding?.metadata?.conditions)).toBe(true);
  });

  test('should detect structured guard objects in conditions', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER');
    const conditions = finding?.metadata?.conditions as Array<{kind: string; value?: string}>;
    expect(conditions).toBeDefined();
    // Check for resourceType condition
    const resourceTypeCond = conditions?.find(c => c.kind === 'resourceType');
    expect(resourceTypeCond).toBeDefined();
    expect(resourceTypeCond?.value).toBe('image');
  });

  test('should detect WEB_ACCESSIBLE_RESOURCES_ARRAY', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_ACCESSIBLE_RESOURCES_ARRAY');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('wound');
  });
});