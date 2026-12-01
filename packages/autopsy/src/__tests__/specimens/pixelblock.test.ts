import path from 'node:path';
import { describe, test, expect } from 'vitest';
import { analyzeExtension } from '../../index';

const PIXELBLOCK_PATH = path.resolve(__dirname, '../../../../../specimens/PixelBlock');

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
    const conditions = finding?.metadata?.conditions as Array<{kind: string; value?: string; header?: string}>;
    expect(conditions).toBeDefined();
    expect(Array.isArray(conditions)).toBe(true);
    
    // Should have 3 conditions:
    // 1. resourceType: 'image' from req.type == 'image'
    // 2. urlNotContains: 'safe-img-pbza' from !safe (where safe = req.url.indexOf('safe-img-pbza') > 0)
    // 3. headerContains: { header: 'referer', value: '//mail.google.com/' } from from_gmail
    
    expect(conditions.length).toBe(3);
    
    // Check for resourceType condition
    const resourceTypeCond = conditions.find(c => c.kind === 'resourceType');
    expect(resourceTypeCond).toBeDefined();
    expect(resourceTypeCond?.value).toBe('image');
    
    // Check for urlNotContains condition
    const urlNotContainsCond = conditions.find(c => c.kind === 'urlNotContains');
    expect(urlNotContainsCond).toBeDefined();
    expect(urlNotContainsCond?.value).toBe('safe-img-pbza');
    
    // Check for headerContains condition
    const headerContainsCond = conditions.find(c => c.kind === 'headerContains');
    expect(headerContainsCond).toBeDefined();
    expect(headerContainsCond?.header).toBe('referer');
    expect(headerContainsCond?.value).toBe('//mail.google.com/');
  });

  test('should detect WEB_ACCESSIBLE_RESOURCES_ARRAY', async () => {
    const report = await analyzeExtension(PIXELBLOCK_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_ACCESSIBLE_RESOURCES_ARRAY');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('wound');
  });
});