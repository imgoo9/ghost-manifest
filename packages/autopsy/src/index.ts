import * as fs from 'fs';
import * as path from 'path';
import type { AutopsyReport, RuleContext, ManifestData } from './types';
import { parseManifest } from './pipeline/manifest-parser';
import { discoverScripts } from './pipeline/script-discovery';
import { parseScript } from './pipeline/ast-analyzer';
import { applyManifestRules, applyScriptRules } from './pipeline/rule-engine';
import { generateReport } from './pipeline/report-generator';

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
    const ast = parseScript(absRoot, script, context.findings);
    if (ast) {
      applyScriptRules(context, ast, script);
    }
  }
  
  // Generate report
  return generateReport(context);
}

// Export types
export type { AutopsyReport, Finding, Severity, ManifestData } from './types';

// CLI entry point
if (require.main === module) {
  const args = process.argv.slice(2);
  const extensionPath = args[0];
  
  if (!extensionPath) {
    console.error('Usage: node dist/index.js <extension-directory>');
    process.exit(1);
  }
  
  analyzeExtension(extensionPath)
    .then(report => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(report.summary.fatal > 0 ? 2 : 0);
    })
    .catch(err => {
      console.error('Error:', err.message);
      process.exit(1);
    });
}