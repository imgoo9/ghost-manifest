import * as fs from 'fs';
import * as path from 'path';
import type { AutopsyReport, RuleContext, ManifestData } from './types';
import { parseManifest } from './pipeline/manifest-parser';
import { discoverScripts } from './pipeline/script-discovery';
import { parseScript } from './pipeline/ast-analyzer';
import { applyManifestRules, applyScriptRules } from './pipeline/rule-engine';
import { generateReport } from './pipeline/report-generator';

/**
 * Determine if a script file is a background script or content script
 */
function getScriptType(filePath: string, manifestData: ManifestData): 'background' | 'content' {
  // Check background scripts
  if (manifestData.background?.scripts) {
    for (const bgScript of manifestData.background.scripts) {
      if (bgScript === filePath) {
        return 'background';
      }
    }
  }
  
  // Check content scripts
  if (manifestData.contentScripts) {
    for (const cs of manifestData.contentScripts) {
      if (cs.js) {
        for (const csScript of cs.js) {
          if (csScript === filePath) {
            return 'content';
          }
        }
      }
    }
  }
  
  return 'content'; // Default to content for safety
}

/**
 * Analyze an extension directory for MV2->MV3 incompatibilities
 */
export async function analyzeExtension(extensionRoot: string): Promise<AutopsyReport> {
  // Resolve to absolute path
  const absRoot = path.resolve(extensionRoot);
  
  if (!fs.existsSync(absRoot)) {
    throw new Error(`Extension directory not found: ${absRoot}`);
  }
  
  // Parse manifest
  let manifestData: ManifestData;
  try {
    manifestData = parseManifest(absRoot);
  } catch (e) {
    const err = e as Error;
    throw new Error(`Failed to parse manifest: ${err.message}`);
  }
  
  // Initialize context
  const context: RuleContext = {
    extensionRoot: absRoot,
    manifestData,
    findings: []
  };
  
  // Apply manifest rules
  applyManifestRules(context);
  
  // Discover scripts
  const scripts = discoverScripts(absRoot, manifestData, context.findings);
  
  // Parse and analyze each script
  for (const script of scripts) {
    const scriptType = getScriptType(script, manifestData);
    const ast = parseScript(absRoot, script, context.findings);
    if (ast) {
      applyScriptRules(context, ast, script, scriptType === 'background');
    }
  }
  
  // Generate report
  return generateReport(context);
}

// Export types
export type { AutopsyReport, Finding, Severity, ManifestData } from './types';

// Re-export formatSummary for CLI
export { formatSummary } from './pipeline/report-generator';