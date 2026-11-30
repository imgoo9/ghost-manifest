import type { AutopsyReport, Finding, RuleContext } from '../types';
import { getFixRecipe } from '../rules/migration-recipes';
import { extractSnippet } from '../utils/snippet-extractor';
import { loadMigrationRules } from '../rules/migration-recipes';

/**
 * Generate final report from rule context
 */
export function generateReport(context: RuleContext): AutopsyReport {
  // Load migration rules for recipes
  const steeringDir = process.cwd() + '/.kiro/steering';
  const migrationRules = loadMigrationRules(steeringDir);
  
  // Process findings
  const processedFindings: Finding[] = [];
  const seen = new Set<string>();
  
  for (const finding of context.findings) {
    // Deduplicate
    const key = `${finding.ruleId}:${finding.file}:${finding.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    
    // Add fix recipe
    const fixRecipe = getFixRecipe(migrationRules, finding.ruleId);
    
    // Extract snippet from file
    let snippet = finding.snippet;
    if (finding.file !== 'manifest.json' && finding.line > 0) {
      const fullPath = context.extensionRoot + '/' + finding.file;
      const extracted = extractSnippet(fullPath, finding.line);
      if (!extracted.startsWith('Error:')) {
        snippet = extracted;
      }
    }
    
    processedFindings.push({
      ...finding,
      fixRecipe,
      snippet
    });
  }
  
  // Sort by file, then line
  processedFindings.sort((a, b) => {
    if (a.file !== b.file) return a.file.localeCompare(b.file);
    return a.line - b.line;
  });
  
  // Calculate summary
  const summary = {
    total: processedFindings.length,
    fatal: processedFindings.filter(f => f.severity === 'fatal').length,
    wound: processedFindings.filter(f => f.severity === 'wound').length,
    scar: processedFindings.filter(f => f.severity === 'scar').length
  };
  
  return {
    extensionName: context.manifestData.name,
    extensionVersion: context.manifestData.version,
    findings: processedFindings,
    summary
  };
}

/**
 * Format summary as human-readable text
 */
export function formatSummary(report: AutopsyReport): string {
  let output = `Extension: ${report.extensionName} v${report.extensionVersion}\n`;
  output += `${'='.repeat(50)}\n\n`;
  output += `Total findings: ${report.summary.total}\n`;
  output += `  Fatal: ${report.summary.fatal}\n`;
  output += `  Wound: ${report.summary.wound}\n`;
  output += `  Scar:  ${report.summary.scar}\n\n`;
  
  if (report.findings.length > 0) {
    output += 'Findings:\n';
    for (const finding of report.findings) {
      output += `  [${finding.severity.toUpperCase()}] ${finding.file}:${finding.line} - ${finding.ruleId}\n`;
      output += `    ${finding.explanation}\n\n`;
    }
  }
  
  return output;
}