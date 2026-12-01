import { analyzeExtension, formatSummary } from './index';
import * as fs from 'fs';

interface CliArgs {
  json: boolean;
  summary: boolean;
  output?: string;
  help: boolean;
  extensionPath?: string;
}

/**
 * Parse command line arguments
 */
function parseArgs(args: string[]): CliArgs {
  const result: CliArgs = {
    json: false,
    summary: false,
    help: false
  };
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    if (!arg) continue;
    
    if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg === '--json') {
      result.json = true;
    } else if (arg === '--summary') {
      result.summary = true;
    } else if (arg === '--output' || arg === '-o') {
      if (i + 1 < args.length) {
        result.output = args[++i];
      }
    } else if (!arg.startsWith('-')) {
      result.extensionPath = arg;
    }
  }
  
  return result;
}

/**
 * Display usage information
 */
function displayHelp(): void {
  console.log(`Usage: autopsy [options] <extension-directory>

Options:
  --json           Output results as JSON (default)
  --summary        Output human-readable summary
  --output, -o     Write output to file instead of stdout
  --help, -h       Display this help message

Exit codes:
  0 - No fatal findings
  1 - Invalid arguments
  2 - One or more fatal findings`);
}

/**
 * Main CLI entry point
 */
export async function main(args: string[] = process.argv.slice(2)): Promise<void> {
  const parsed = parseArgs(args);
  
  if (parsed.help) {
    displayHelp();
    return;
  }
  
  if (!parsed.extensionPath) {
    console.error('Error: Extension directory required');
    displayHelp();
    process.exit(1);
  }
  
  const extPath = parsed.extensionPath;
  
  // Check directory exists
  if (!fs.existsSync(extPath)) {
    console.error(`Error: Directory not found: ${extPath}`);
    process.exit(1);
  }
  
  // Check manifest.json exists
  const manifestPath = extPath + '/manifest.json';
  if (!fs.existsSync(manifestPath)) {
    console.error(`Error: manifest.json not found in ${extPath}`);
    process.exit(1);
  }
  
  try {
    const report = await analyzeExtension(extPath);
    
    // Default to JSON output
    const outputJson = parsed.json || (!parsed.summary);
    let output: string;
    
    if (outputJson) {
      output = JSON.stringify(report, null, 2);
    } else {
      output = formatSummary(report);
    }
    
    if (parsed.output) {
      fs.writeFileSync(parsed.output, output, 'utf-8');
      console.log(`Output written to ${parsed.output}`);
    } else {
      console.log(output);
    }
    
    // Exit with code 2 if fatal findings exist
    process.exit(report.summary.fatal > 0 ? 2 : 0);
  } catch (e) {
    const err = e as Error;
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(e => {
    console.error('Fatal error:', e);
    process.exit(1);
  });
}