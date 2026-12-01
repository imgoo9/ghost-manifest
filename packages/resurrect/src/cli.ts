#!/usr/bin/env tsx

import { readFileSync, writeFileSync, copyFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { resolve, join, basename } from 'path';

// Types
interface ManifestV2 {
  manifest_version: number;
  [key: string]: any;
}

interface ManifestV3 {
  manifest_version: 3;
  [key: string]: any;
}

interface AutopsyReport {
  manifest_version: number;
  issues: Array<{
    rule: string;
    description: string;
    files: Array<{ file: string; line: number; code: string }>;
  }>;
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

function copyDirectory(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  const entries = readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    
    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
    } else {
      copyFile(srcPath, destPath);
    }
  }
}

function convertManifestV2toV3(manifest: ManifestV2): ManifestV3 {
  const mv3: ManifestV3 = {
    manifest_version: 3,
    name: manifest.name,
    version: manifest.version,
    description: manifest.description,
    permissions: [],
    host_permissions: []
  };

  // Split permissions and host_permissions
  if (manifest.permissions && Array.isArray(manifest.permissions)) {
    for (const perm of manifest.permissions) {
      if (typeof perm === 'string' && perm.includes('*')) {
        mv3.host_permissions.push(perm);
      } else {
        mv3.permissions.push(perm);
      }
    }
  }

  // Convert background
  if (manifest.background) {
    if (manifest.background.scripts) {
      mv3.background = {
        service_worker: manifest.background.scripts[0],
        type: 'module'
      };
    } else if (manifest.background.page) {
      // Background page requires agent intervention
      mv3.background = {
        service_worker: 'background.js'
      };
    }
  }

  // Convert browser_action/page_action to action
  if (manifest.browser_action) {
    mv3.action = manifest.browser_action;
  } else if (manifest.page_action) {
    mv3.action = manifest.page_action;
  }

  // Convert web_accessible_resources to object format
  if (manifest.web_accessible_resources && Array.isArray(manifest.web_accessible_resources)) {
    mv3.web_accessible_resources = manifest.web_accessible_resources.map((resource: string) => ({
      resources: [resource],
      matches: ['<all_urls>']
    }));
  }

  // Convert content_scripts
  if (manifest.content_scripts) {
    mv3.content_scripts = manifest.content_scripts.map((cs: any) => ({
      ...cs,
      run_at: cs.run_at || 'document_end'
    }));
  }

  // Keep icons
  if (manifest.icons) {
    mv3.icons = manifest.icons;
  }

  return mv3;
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

  // Read manifest
  const manifestPath = join(specimenDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    console.error(`No manifest.json found in ${specimenDir}`);
    process.exit(1);
  }

  const manifestV2 = readJsonFile(manifestPath) as ManifestV2;

  // Convert to MV3
  const manifestV3 = convertManifestV2toV3(manifestV2);

  // Create output directory
  mkdirSync(outputDir, { recursive: true });

  // Copy all files from specimen
  copyDirectory(specimenDir, outputDir);

  // Write converted manifest
  writeJsonFile(join(outputDir, 'manifest.json'), manifestV3);

  // Write placeholder rules.json (DNR converter will populate)
  writeJsonFile(join(outputDir, 'rules.json'), {
    version: '1.0',
    rules: []
  });

  // Write placeholder autopsy report (autopsy will populate)
  const autopsy: AutopsyReport = {
    manifest_version: 2,
    issues: []
  };
  writeJsonFile(join(outputDir, 'autopsy.json'), autopsy);

  // Write needs-agent.json
  const needsAgent: NeedsAgent = {
    required: false,
    reasons: []
  };
  writeJsonFile(join(outputDir, 'needs-agent.json'), needsAgent);

  console.log(`Resurrected ${basename(specimenDir)} to ${outputDir}`);
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
