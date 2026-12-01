import type { RuleContext } from '../types';
import { getManifestRules, getScriptRules } from '../rules/registry';

/**
 * Apply all manifest-scoped rules
 */
export function applyManifestRules(context: RuleContext): void {
  const manifestRules = getManifestRules();
  for (const rule of manifestRules) {
    try {
      rule.detector(context);
    } catch (e) {
      // Continue with other rules if one fails
      console.warn(`Rule ${rule.id} failed:`, e);
    }
  }
}

/**
 * Apply all script-scoped rules to an AST
 */
export function applyScriptRules(
  context: RuleContext,
  ast: any,
  filePath: string,
  isBackgroundScript: boolean = false
): void {
  const scriptRules = getScriptRules();
  for (const rule of scriptRules) {
    try {
      (rule.detector as (context: RuleContext, ast: any, filePath?: string, isBackgroundScript?: boolean) => void)(context, ast, filePath, isBackgroundScript);
    } catch (e) {
      // Continue with other rules if one fails
      console.warn(`Rule ${rule.id} failed for ${filePath}:`, e);
    }
  }
}