import * as acorn from 'acorn';
import * as fs from 'fs';
import type { Finding } from '../types';

/**
 * Parse a JavaScript file and return the AST
 */
export function parseScript(
  extensionRoot: string,
  filePath: string,
  findings: Finding[]
): acorn.Program | null {
  const fullPath = extensionRoot + '/' + filePath;
  
  if (!fs.existsSync(fullPath)) {
    findings.push({
      ruleId: 'MISSING_SCRIPT',
      severity: 'wound',
      file: filePath,
      line: 1,
      snippet: filePath,
      explanation: `Script file "${filePath}" does not exist.`,
      fixRecipe: 'Create the missing script file or remove the reference from manifest.json.'
    });
    return null;
  }

  try {
    const code = fs.readFileSync(fullPath, 'utf-8');
    const ast = acorn.parse(code, {
      ecmaVersion: 2020,
      sourceType: 'script',
      locations: true,
      allowHashBang: true,
      allowAwaitOutsideFunction: true,
      allowImportExportEverywhere: true,
      allowReturnOutsideFunction: true
    }) as acorn.Program;
    return ast;
  } catch (e) {
    const error = e as any;
    const line = error.loc?.line || 1;
    const column = error.loc?.column || 0;
    
    findings.push({
      ruleId: 'PARSE_ERROR',
      severity: 'fatal',
      file: filePath,
      line,
      snippet: `Parse error at line ${line}, column ${column}: ${String(error.message)}`,
      explanation: `Syntax error in ${filePath}: ${String(error.message)}`,
      fixRecipe: 'Fix the JavaScript syntax error in the script file.',
      metadata: { errorMessage: String(error.message) ?? String(error) }
    });
    return null;
  }
}