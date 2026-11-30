import { describe, test, expect, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseScript } from '../../pipeline/ast-analyzer';
import { detectDeprecatedExtensionAPI, detectChromeTabsExecuteScript, detectGetBackgroundPage, detectChromeBrowserAction, detectChromePageAction } from '../../rules/deprecated-api-rules';
import type { RuleContext } from '../../types';

const testDir = path.join(__dirname, '__deprecated_api_test__');

describe('deprecated-api-rules', () => {
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  test('should detect chrome.extension.getURL', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      var url = chrome.extension.getURL('popup.html');
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectDeprecatedExtensionAPI(context, ast, 'bg.js');
    }

    const finding = findings.find(f => f.ruleId === 'DEPRECATED_EXTENSION_API');
    expect(finding).toBeDefined();
    expect(finding?.metadata?.apiName).toBe('getURL');
  });

  test('should detect chrome.tabs.executeScript', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      chrome.tabs.executeScript(tabId, { code: 'alert(1)' });
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectChromeTabsExecuteScript(context, ast, 'bg.js');
    }

    expect(findings.find(f => f.ruleId === 'CHROME_TABS_EXECUTE_SCRIPT')).toBeDefined();
  });

  test('should detect chrome.runtime.getBackgroundPage', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      chrome.runtime.getBackgroundPage(function(bg) { });
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectGetBackgroundPage(context, ast, 'bg.js');
    }

    const finding = findings.find(f => f.ruleId === 'GET_BACKGROUND_PAGE');
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe('fatal');
  });

  test('should detect chrome.browserAction', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      chrome.browserAction.setBadgeText({ text: '5' });
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectChromeBrowserAction(context, ast, 'bg.js');
    }

    expect(findings.find(f => f.ruleId === 'CHROME_BROWSER_ACTION')).toBeDefined();
  });

  test('should detect chrome.pageAction', () => {
    fs.writeFileSync(path.join(testDir, 'bg.js'), `
      chrome.pageAction.show(tabId);
    `);

    const findings: any[] = [];
    const context: RuleContext = {
      extensionRoot: testDir,
      manifestData: { manifestVersion: 2, name: 'Test', version: '1.0', permissions: [] },
      findings
    };
    const ast = parseScript(testDir, 'bg.js', findings);
    
    if (ast) {
      detectChromePageAction(context, ast, 'bg.js');
    }

    expect(findings.find(f => f.ruleId === 'CHROME_PAGE_ACTION')).toBeDefined();
  });
});