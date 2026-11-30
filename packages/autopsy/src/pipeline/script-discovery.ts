import * as fs from 'fs';
import * as path from 'path';
import type { ManifestData, Finding } from '../types';
import { extractScriptSources } from '../utils/html-parser';

/**
 * Discover all JavaScript files referenced in the manifest
 */
export function discoverScripts(
  extensionRoot: string,
  manifestData: ManifestData,
  findings: Finding[]
): string[] {
  const scripts = new Set<string>();

  // Background scripts (MV2)
  if (manifestData.background?.scripts) {
    for (const script of manifestData.background.scripts) {
      const resolved = path.join(extensionRoot, script);
      if (fs.existsSync(resolved)) {
        scripts.add(script);
      } else {
        findings.push({
          ruleId: 'MISSING_SCRIPT',
          severity: 'wound',
          file: 'manifest.json',
          line: 1,
          snippet: `  "background": { "scripts": ["${script}"] }`,
          explanation: `Background script "${script}" referenced in manifest.json does not exist.`,
          fixRecipe: 'Create the missing script file or update manifest.json to reference correct paths.'
        });
      }
    }
  }

  // Background page (MV2) - extract scripts from HTML
  if (manifestData.background?.page) {
    const htmlPath = path.join(extensionRoot, manifestData.background.page);
    if (fs.existsSync(htmlPath)) {
      try {
        const htmlContent = fs.readFileSync(htmlPath, 'utf-8');
        const scriptSources = extractScriptSources(htmlContent);
        for (const src of scriptSources) {
          const resolved = path.join(extensionRoot, path.dirname(manifestData.background.page!), src);
          if (fs.existsSync(resolved)) {
            scripts.add(path.join(path.dirname(manifestData.background.page!), src));
          } else {
            findings.push({
              ruleId: 'MISSING_SCRIPT',
              severity: 'wound',
              file: manifestData.background.page,
              line: 1,
              snippet: `<script src="${src}">`,
              explanation: `Script "${src}" referenced in background page does not exist.`,
              fixRecipe: 'Create the missing script file or update the HTML file to reference correct paths.'
            });
          }
        }
      } catch (e) {
        // Ignore parse errors for HTML
      }
    }
  }

  // Content scripts
  if (manifestData.contentScripts) {
    for (const cs of manifestData.contentScripts) {
      if (cs.js) {
        for (const script of cs.js) {
          const resolved = path.join(extensionRoot, script);
          if (fs.existsSync(resolved)) {
            scripts.add(script);
          } else {
            findings.push({
              ruleId: 'MISSING_SCRIPT',
              severity: 'wound',
              file: 'manifest.json',
              line: 1,
              snippet: `  "content_scripts": [{ "js": ["${script}"] }]`,
              explanation: `Content script "${script}" referenced in manifest.json does not exist.`,
              fixRecipe: 'Create the missing script file or update manifest.json to reference correct paths.'
            });
          }
        }
      }
    }
  }

  return Array.from(scripts);
}