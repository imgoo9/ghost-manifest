import { describe, test, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseScript } from '../../pipeline/ast-analyzer';
import { detectWebRequestBlocking } from '../../rules/web-request-rules';
import type { RuleContext } from '../../types';

const testDir = path.join(__dirname, '__web_request_test__');

describe('detectWebRequestBlocking', () => {
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  test('should detect onBeforeSendHeaders blocking listener', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      chrome.webRequest.onBeforeSendHeaders.addListener(
        function(details) {
          return { requestHeaders: [{ name: 'X-Test', value: 'true' }] };
        },
        { urls: ['*://*.google.com/*'], types: ['image', 'xmlhttprequest'] },
        ['requestHeaders', 'blocking']
      );
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectWebRequestBlocking(context, ast, 'bg.js');
    }

    const finding = findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
    expect(finding?.metadata?.eventName).toBe('onBeforeSendHeaders');
    expect(finding?.metadata?.urlPatterns).toContain('*://*.google.com/*');
    expect(finding?.metadata?.extraInfoSpec).toContain('blocking');
  });

  test('should detect onBeforeRequest with cancel', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      chrome.webRequest.onBeforeRequest.addListener(
        function(details) {
          return { cancel: true };
        },
        { urls: ['*://tracker.com/*'] },
        ['blocking']
      );
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectWebRequestBlocking(context, ast, 'bg.js');
    }

    const finding = findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER');
    expect(finding).toBeDefined();
    expect(finding?.metadata?.returnBehaviors).toContain('cancel');
  });

  test('should classify dynamic header rewrite', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      chrome.webRequest.onBeforeSendHeaders.addListener(
        function(details) {
          return { requestHeaders: [{ name: 'Authorization', value: 'Bearer token' }] };
        },
        { urls: ['*://*/*'] },
        ['requestHeaders', 'blocking']
      );
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectWebRequestBlocking(context, ast, 'bg.js');
    }

    const finding = findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER');
    expect(finding?.metadata?.classification).toBe('dynamic header rewrite');
  });

  test('should not detect non-blocking listeners', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      chrome.webRequest.onCompleted.addListener(
        function(details) { console.log(details.url); },
        { urls: ['*://*/*'] }
      );
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectWebRequestBlocking(context, ast, 'bg.js');
    }

    expect(findings.find(f => f.ruleId === 'WEB_REQUEST_BLOCKING_LISTENER')).toBeUndefined();
  });
});