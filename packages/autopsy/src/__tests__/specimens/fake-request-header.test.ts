import path from 'node:path';
import { describe, test, expect } from 'vitest';
import { analyzeExtension } from '../../index';

const FAKE_REQUEST_HEADER_PATH = path.resolve(__dirname, '../../../../../specimens/fake-request-header');

describe('fake-request-header specimen', () => {
  test('should detect MANIFEST_VERSION', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'MANIFEST_VERSION');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
  });

  test('should detect BACKGROUND_SCRIPTS', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'BACKGROUND_SCRIPTS');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
    expect(finding?.explanation).toContain('datastore.js');
    expect(finding?.explanation).toContain('policy.js');
    expect(finding?.explanation).toContain('events.js');
  });

  test('should detect WEB_REQUEST_BLOCKING permission', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
  });

  test('should detect WEB_REQUEST_BLOCKING_LISTENER in events.js', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER' && f.file === 'events.js');
    expect(finding).toBeDefined();
    expect(finding?.metadata?.eventName).toBe('onBeforeSendHeaders');
  });

  test('should classify as dynamic header rewrite', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER');
    expect(finding?.metadata?.classification).toBe('dynamic header rewrite');
  });

  test('should detect CSP_UNSAFE_EVAL', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'CSP_UNSAFE_EVAL');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
  });

  test('should detect LOCAL_STORAGE in datastore.js', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'LOCAL_STORAGE' && f.file === 'datastore.js');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('wound');
  });

  test('should detect DEPRECATED_EXTENSION_API for onMessage', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'DEPRECATED_EXTENSION_API' && f.file === 'events.js');
    expect(finding).toBeDefined();
    expect(finding?.metadata?.apiName).toBe('onMessage');
  });

  test('should detect DEPRECATED_EXTENSION_API for sendMessage', async () => {
    const report = await analyzeExtension(FAKE_REQUEST_HEADER_PATH);
    const finding = report.findings.find(f => f.ruleId === 'DEPRECATED_EXTENSION_API' && f.file === 'datastore.js');
    expect(finding).toBeDefined();
    expect(finding?.metadata?.apiName).toBe('sendMessage');
  });
});