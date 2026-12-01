#!/usr/bin/env tsx

import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { resolve, join, basename } from 'path';
import { convertListener, convertManifest, DNRRule, NeedsAgentItem, ListenerMetadata } from '../../dnr-converter/dist/index.js';

// Types
interface ManifestV2 {
  manifest_version: number;
  [key: string]: any;
}

interface ManifestV3 {
  manifest_version: 3;
  [key: string]: any;
}

interface AutopsyIssue {
  rule: string;
  description: string;
  files: Array<{ file: string; line: number; code: string }>;
  metadata?: ListenerMetadata;
}

interface AutopsyReport {
  manifest_version: number;
  issues: AutopsyIssue[];
}

interface NeedsAgent {
  required: boolean;
  reasons: string[];
}

function readJsonFile(path: string): any {
  const content = readFileSync(path, 'utf8');
  return JSON.parse(content);
}

function writeJsonFile(path: string, data: any): void {
  mkdirSync(resolve(path, '..'), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
}

function copyFile(src: string, dest: string): void {
  mkdirSync(resolve(dest, '..'), { recursive: true });
  copyFileSync(src, dest);
}

function copyDirectory(src: string, dest: string, excludeJs: boolean = false): void {
  mkdirSync(dest, { recursive: true });
  const entries = readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    
    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath, excludeJs);
    } else {
      // Skip JS files when PORT_NOTES.md exists, and skip manifest.json (it's already been converted)
      const skipJs = excludeJs && (entry.name.endsWith('.js') || entry.name.endsWith('.ts'));
      const skipManifest = entry.name === 'manifest.json';
      
      if (skipJs || skipManifest) {
        continue;
      }
      
      copyFile(srcPath, destPath);
    }
  }
}

function convertManifestV2toV3(mv2Manifest: ManifestV2, rulesFile: string): { manifest: ManifestV3, needsAgent: NeedsAgentItem[] } {
  const result = convertManifest(mv2Manifest, rulesFile);
  return { manifest: result.manifest, needsAgent: result.needsAgent };
}

async function main() {
  const args = process.argv.slice(2);
  
  // Parse arguments manually
  let specimenDir: string | null = null;
  let outputDir: string | null = null;
  
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out' && i + 1 < args.length) {
      outputDir = args[i + 1];
      i++;
    } else if (!args[i].startsWith('--')) {
      specimenDir = args[i];
    }
  }

  if (!specimenDir || !outputDir) {
    console.error('Usage: resurrect <specimenDir> --out <outputDir>');
    process.exit(1);
  }

  if (!existsSync(specimenDir)) {
    console.error(`Specimen directory not found: ${specimenDir}`);
    process.exit(1);
  }

  // Check if port already done (PORT_NOTES.md exists)
  const portNotesPath = join(outputDir, 'PORT_NOTES.md');
  const portAlreadyDone = existsSync(portNotesPath);
  
  // Read manifest
  const manifestPath = join(specimenDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    console.error(`No manifest.json found in ${specimenDir}`);
    process.exit(1);
  }

  const manifestV2 = readJsonFile(manifestPath) as ManifestV2;

  // Determine output directories
  const outputSpecimenDir = outputDir;
  
  // Read autopsy.json from specimen if exists
  const autopsyPath = join(outputSpecimenDir, 'autopsy.json');
  const autopsyDataRaw: any = existsSync(autopsyPath) 
    ? readJsonFile(autopsyPath) 
    : null;
  
  // Normalize autopsy format - extract issues from findings if present
  let issues: AutopsyIssue[] = [];
  if (autopsyDataRaw) {
    if (autopsyDataRaw.findings && Array.isArray(autopsyDataRaw.findings)) {
      // autopsy package format: findings with ruleId
      issues = autopsyDataRaw.findings.map((f: any) => ({
        rule: f.ruleId,
        description: f.explanation,
        files: [{ file: f.file, line: f.line, code: f.snippet }],
        metadata: f.metadata
      }));
    } else if (autopsyDataRaw.issues && Array.isArray(autopsyDataRaw.issues)) {
      // Resurrect format: issues array
      issues = autopsyDataRaw.issues;
    }
  }
  const autopsyData: AutopsyReport = {
    manifest_version: 2,
    issues
  };

  // Process WEB_REQUEST_BLOCKING_LISTENER findings and collect rules
  const allRules: DNRRule[] = [];
  const allNeedsAgent: NeedsAgentItem[] = [];
  
  for (const issue of autopsyData.issues) {
    if (issue.rule === 'WEB_REQUEST_BLOCKING_LISTENER' && issue.metadata) {
      const { rules, needsAgent } = convertListener(issue.metadata);
      allRules.push(...rules);
      allNeedsAgent.push(...needsAgent);
    }
  }

  // Renumber rules starting from 1
  const renumberedRules = allRules.map((rule, index) => ({
    ...rule,
    id: index + 1
  }));

  // Write rules.json as plain JSON array
  writeJsonFile(join(outputSpecimenDir, 'rules.json'), renumberedRules);

  // Convert manifest using dnr-converter
  const { manifest, needsAgent } = convertManifestV2toV3(manifestV2, 'rules.json');
  
  // Merge needsAgent from manifest conversion and listener conversion
  const mergedNeedsAgent = [...needsAgent, ...allNeedsAgent];
  
  // Write manifest
  writeJsonFile(join(outputSpecimenDir, 'manifest.json'), manifest);

  // Copy files (skip JS if port already done)
  const excludeJs = portAlreadyDone;
  copyDirectory(specimenDir, outputSpecimenDir, excludeJs);

  // Write/update autopsy.json (preserve or overwrite)
  writeJsonFile(join(outputSpecimenDir, 'autopsy.json'), autopsyData);

  // Write needs-agent.json
  const needsAgentResult: NeedsAgent = {
    required: mergedNeedsAgent.length > 0,
    reasons: mergedNeedsAgent.map(item => item.reason)
  };
  writeJsonFile(join(outputSpecimenDir, 'needs-agent.json'), needsAgentResult);

  console.log(`${portAlreadyDone ? 'Updated' : 'Resurrected'} ${basename(specimenDir)} to ${outputSpecimenDir}`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
