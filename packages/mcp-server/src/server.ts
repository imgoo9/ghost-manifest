#!/usr/bin/env tsx

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { fileURLToPath } from 'url';
import { dirname, join, resolve } from 'path';
import { execFile } from 'child_process';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';

// Determine repo root by walking up until finding package.json with name 'ghost-manifest'
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let repoRootPromise: Promise<string> | null = null;

async function findRepoRoot(startDir: string): Promise<string> {
  let currentDir = startDir;
  while (currentDir !== '/') {
    try {
      const pkgPath = join(currentDir, 'package.json');
      const pkgContent = await fs.readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);
      if (pkg.name === 'ghost-manifest') {
        return currentDir;
      }
    } catch {
      // Ignore errors, keep walking up
    }
    currentDir = dirname(currentDir);
  }
  throw new Error('Could not find repo root (package.json with name "ghost-manifest")');
}

export async function getRepoRoot(): Promise<string> {
  if (!repoRootPromise) {
    repoRootPromise = findRepoRoot(__dirname);
  }
  return repoRootPromise;
}

// Export REPO_ROOT for tests (resolved eagerly)
let REPO_ROOT: string;
try {
  // Synchronous fallback for test environments where we can use sync fs
  const fsSync = await import('fs');
  let currentDir = __dirname;
  while (currentDir !== '/') {
    try {
      const pkgPath = join(currentDir, 'package.json');
      const pkgContent = fsSync.readFileSync(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);
      if (pkg.name === 'ghost-manifest') {
        REPO_ROOT = currentDir;
        break;
      }
    } catch {
      // Ignore errors, keep walking up
    }
    currentDir = dirname(currentDir);
  }
  if (!REPO_ROOT) {
    throw new Error('Could not determine REPO_ROOT');
  }
} catch (e) {
  // If sync fails, use async
  REPO_ROOT = await getRepoRoot();
}

export { REPO_ROOT };

// Import autopsy module dynamically
let analyzeExtension: (dir: string) => Promise<any>;

async function loadAutopsy() {
  if (!analyzeExtension) {
    const autopsyModule = await import('autopsy');
    analyzeExtension = autopsyModule.analyzeExtension;
  }
  return analyzeExtension;
}

// Zod schemas
const AutopsyParamsSchema = z.object({
  extensionDir: z.string().min(1),
});

const ResurrectParamsSchema = z.object({
  extensionDir: z.string().min(1),
  outDir: z.string().min(1),
});

const SeanceParamsSchema = z.object({
  scenario: z.string().min(1),
  mv2Dir: z.string().min(1),
  mv3Dir: z.string().min(1),
});

// Helper: resolve path and check for specimens/ restriction
function resolvePath(base: string, path: string): string {
  const resolved = resolve(base, path);
  if (resolved.includes('/specimens/') || resolved.startsWith(base + '/specimens')) {
    throw new Error('Cannot write to specimens/ directory (read-only corpses)');
  }
  return resolved;
}

// Tool handlers (exported for unit tests)
export async function handleAutopsy(extensionDir: string) {
  const autopsyModule = await loadAutopsy();
  const report = await autopsyModule(extensionDir);
  const summary = await import('autopsy').then(m => m.formatSummary(report));
  return {
    report,
    summary,
  };
}

export async function handleResurrect(extensionDir: string, outDir: string) {
  const resolvedOutDir = resolvePath(REPO_ROOT, outDir);
  
  return new Promise<{ output: string; rules: any }>((resolve, reject) => {
    const args = [extensionDir, '--out', resolvedOutDir];
    const child = execFile(
      'npx',
      ['tsx', join(REPO_ROOT, 'packages', 'resurrect', 'src', 'cli.ts'), ...args],
      { cwd: REPO_ROOT },
      (error, stdout, stderr) => {
        if (error) {
          const combinedOutput = stdout + stderr;
          return reject(new Error(`${combinedOutput}\n\nError: ${error.message}`));
        }
        const combinedOutput = stdout + stderr;
        
        // Read rules.json if it exists
        const rulesPath = join(resolvedOutDir, 'rules.json');
        fs.readFile(rulesPath, 'utf-8')
          .then(content => {
            const rules = JSON.parse(content);
            resolve({ output: combinedOutput, rules });
          })
          .catch(() => {
            resolve({ output: combinedOutput, rules: [] });
          });
      }
    );
    
    child.on('error', (err) => reject(err));
  });
}

export async function handleSeance(scenario: string, mv2Dir: string, mv3Dir: string) {
  return new Promise<any>((resolve, reject) => {
    const tmpOut = join(tmpdir(), `seance-report-${process.pid}-${Date.now()}.json`);
    const args = [
      '--scenario', scenario,
      '--mv2', mv2Dir,
      '--mv3', mv3Dir,
      '--out', tmpOut
    ];
    
    const child = execFile(
      'npx',
      ['tsx', join(REPO_ROOT, 'packages', 'seance', 'src', 'cli.ts'), ...args],
      { cwd: REPO_ROOT },
      (error, stdout, stderr) => {
        const combinedOutput = stdout + stderr;
        
        fs.readFile(tmpOut, 'utf-8')
          .then(content => {
            const report = JSON.parse(content);
            resolve(report);
          })
          .catch(() => {
            // Fall back to parsing stdout for report if file not found
            resolve({ output: combinedOutput, verdict: 'ERROR' });
          });
      }
    );
    
    child.on('error', (err) => reject(err));
  });
}

export async function handleListMv3Rules() {
  const rulesPath = join(REPO_ROOT, '.kiro', 'steering', 'mv3-rules.md');
  const content = await fs.readFile(rulesPath, 'utf-8');
  
  // Strip frontmatter if present
  const lines = content.split('\n');
  let startLine = 0;
  if (lines[0] === '---') {
    const endFrontmatter = lines.findIndex((line, idx) => idx > 0 && line === '---');
    if (endFrontmatter !== -1) {
      startLine = endFrontmatter + 1;
    }
  }
  
  return {
    content: lines.slice(startLine).join('\n').trim()
  };
}

// Export tool handlers and schemas for testing
export const toolHandlers = {
  handleAutopsy,
  handleResurrect,
  handleSeance,
  handleListMv3Rules,
};

export const schemas = {
  AutopsyParams: AutopsyParamsSchema,
  ResurrectParams: ResurrectParamsSchema,
  SeanceParams: SeanceParamsSchema,
};

// Main server setup
async function main() {
  const server = new McpServer({
    name: 'ghost-manifest-mcp',
    version: '1.0.0',
  }, {
    capabilities: {
      tools: {},
    },
  });

  // Register tools
  server.tool(
    'autopsy',
    'Analyze an MV2 extension for MV3 incompatibilities',
    AutopsyParamsSchema.shape,
    async (params: any) => {
      const result = await handleAutopsy(params.extensionDir);
      return {
        content: [
          { type: 'text', text: JSON.stringify(result.report, null, 2) },
          { type: 'text', text: '\n\n' + result.summary },
        ],
      };
    }
  );

  server.tool(
    'resurrect',
    'Migrate an MV2 extension to MV3 using the resurrect CLI',
    ResurrectParamsSchema.shape,
    async (params: any) => {
      const result = await handleResurrect(params.extensionDir, params.outDir);
      return {
        content: [
          { type: 'text', text: result.output },
          { type: 'text', text: '\n\nrules.json:\n' + JSON.stringify(result.rules, null, 2) },
        ],
      };
    }
  );

  server.tool(
    'seance',
    'Run Firefox (MV2) vs Chrome (MV3) behavioral comparison',
    SeanceParamsSchema.shape,
    async (params: any) => {
      const result = await handleSeance(params.scenario, params.mv2Dir, params.mv3Dir);
      return {
        content: [
          { type: 'text', text: JSON.stringify(result, null, 2) },
        ],
      };
    }
  );

  server.tool(
    'list_mv3_rules',
    'Return the Manifest V2 to V3 migration rules',
    {},
    async () => {
      const result = await handleListMv3Rules();
      return {
        content: [
          { type: 'text', text: result.content },
        ],
      };
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Ghost Manifest MCP server running on stdio');
}

// Only run main if this is the entry point
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error('Fatal error in main:', err);
    process.exit(1);
  });
}
