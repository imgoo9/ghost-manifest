import type { RuleContext, Severity, Finding } from '../types';

export function detectManifestVersion(context: RuleContext): void {
  if (context.manifestData.manifestVersion === 2) {
    context.findings.push({
      ruleId: 'MANIFEST_VERSION',
      severity: 'fatal',
      file: 'manifest.json',
      line: 1,
      snippet: `  "manifest_version": 2,`,
      explanation: 'This extension uses Manifest V2, which was disabled in Chrome 2025 and removed from the Web Store in August 2026.',
      fixRecipe: 'Migrate to manifest_version: 3. See the Ghost Manifest power for automated migration.'
    });
  }
}

export function detectBackgroundScripts(context: RuleContext): void {
  if (context.manifestData.background?.scripts?.length) {
    context.findings.push({
      ruleId: 'BACKGROUND_SCRIPTS',
      severity: 'fatal',
      file: 'manifest.json',
      line: 1,
      snippet: `  "background": {\n    "scripts": ${JSON.stringify(context.manifestData.background.scripts)}`,
      explanation: `This extension uses background scripts: ${context.manifestData.background.scripts.join(', ')}. MV3 requires service workers instead.`,
      fixRecipe: 'Replace background.scripts with background.service_worker in manifest.json.'
    });
  }
}

export function detectBackgroundPersistent(context: RuleContext): void {
  if (context.manifestData.background?.persistent === true) {
    context.findings.push({
      ruleId: 'BACKGROUND_PERSISTENT',
      severity: 'wound',
      file: 'manifest.json',
      line: 1,
      snippet: `  "background": {\n    "persistent": true`,
      explanation: 'Background persistent flag is only used in MV2. MV3 service workers are event-driven and cannot be persistent.',
      fixRecipe: 'Remove the persistent flag - service workers are non-persistent by design.'
    });
  }
}

export function detectBrowserAction(context: RuleContext): void {
  if (context.manifestData.browserAction) {
    context.findings.push({
      ruleId: 'BROWSER_ACTION',
      severity: 'wound',
      file: 'manifest.json',
      line: 1,
      snippet: `  "browser_action": {...}`,
      explanation: 'browser_action is MV2-only. Use "action" for MV3.',
      fixRecipe: 'Rename "browser_action" to "action" in manifest.json.'
    });
  }
}

export function detectPageAction(context: RuleContext): void {
  if (context.manifestData.pageAction) {
    context.findings.push({
      ruleId: 'PAGE_ACTION',
      severity: 'wound',
      file: 'manifest.json',
      line: 1,
      snippet: `  "page_action": {...}`,
      explanation: 'page_action is MV2-only. Use "action" for MV3.',
      fixRecipe: 'Replace "page_action" with "action" in manifest.json.'
    });
  }
}

export function detectWebRequestBlocking(context: RuleContext): void {
  if (context.manifestData.permissions.includes('webRequestBlocking') ||
      context.manifestData.permissions.includes('webRequestBlocking')) {
    context.findings.push({
      ruleId: 'WEB_REQUEST_BLOCKING',
      severity: 'fatal',
      file: 'manifest.json',
      line: 1,
      snippet: `  "permissions": ["webRequestBlocking"]`,
      explanation: 'webRequestBlocking permission is required for blocking webRequest listeners. In MV3, use declarativeNetRequest instead.',
      fixRecipe: 'Replace webRequestBlocking with declarativeNetRequest permission and use DNR rules for blocking.'
    });
  }
}

export function detectHostPermissions(context: RuleContext): void {
  const hostPermissions = context.manifestData.hostPermissions || [];
  if (hostPermissions.length > 0) {
    context.findings.push({
      ruleId: 'HOST_PERMISSIONS',
      severity: 'wound',
      file: 'manifest.json',
      line: 1,
      snippet: `  "host_permissions": ${JSON.stringify(hostPermissions)}`,
      explanation: 'Host permissions are separated in MV3: use "host_permissions" for URLs, "permissions" for APIs.',
      fixRecipe: 'Move host URL patterns to "host_permissions" array in manifest.json.'
    });
  }
}

export function detectCSPStringFormat(context: RuleContext): void {
  const csp = context.manifestData.contentSecurityPolicy;
  if (typeof csp === 'string') {
    context.findings.push({
      ruleId: 'CSP_STRING_FORMAT',
      severity: 'wound',
      file: 'manifest.json',
      line: 1,
      snippet: `  "content_security_policy": "${csp}"`,
      explanation: 'MV2 allows string CSP. MV3 requires an object with extension_pages and/or sandbox properties.',
      fixRecipe: 'Convert CSP string to object format: { "extension_pages": "..." }'
    });
  }
}

export function detectCSPUnsafeEval(context: RuleContext): void {
  const csp = context.manifestData.contentSecurityPolicy;
  if (typeof csp === 'string' && csp.includes('unsafe-eval')) {
    context.findings.push({
      ruleId: 'CSP_UNSAFE_EVAL',
      severity: 'fatal',
      file: 'manifest.json',
      line: 1,
      snippet: `  "content_security_policy": "${csp}"`,
      explanation: 'unsafe-eval is not allowed in MV3 extension pages CSP.',
      fixRecipe: 'Remove unsafe-eval from CSP and refactor any code using eval() or new Function().'
    });
  }
}

export function detectWebAccessibleResourcesArray(context: RuleContext): void {
  const war = context.manifestData.webAccessibleResources;
  if (Array.isArray(war) && war.length > 0 && typeof war[0] === 'string') {
    context.findings.push({
      ruleId: 'WEB_ACCESSIBLE_RESOURCES_ARRAY',
      severity: 'wound',
      file: 'manifest.json',
      line: 1,
      snippet: `  "web_accessible_resources": ${JSON.stringify(war)}`,
      explanation: 'MV2 uses a simple array for web_accessible_resources. MV3 requires an array of objects with resources and matches.',
      fixRecipe: 'Convert to MV3 format: [{ "resources": [...], "matches": ["<all_urls>"] }]'
    });
  }
}

export function applyManifestRules(context: RuleContext): void {
  detectManifestVersion(context);
  detectBackgroundScripts(context);
  detectBackgroundPersistent(context);
  detectBrowserAction(context);
  detectPageAction(context);
  detectWebRequestBlocking(context);
  detectHostPermissions(context);
  detectCSPStringFormat(context);
  detectCSPUnsafeEval(context);
  detectWebAccessibleResourcesArray(context);
}