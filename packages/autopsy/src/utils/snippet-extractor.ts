import * as fs from 'fs';
import * as path from 'path';

/**
 * Extracts a snippet of lines around a target line from a file.
 * 
 * Returns a formatted string containing the requested context lines centered
 * on the target line. Handles edge cases like file start, file end, missing files,
 * and line numbers beyond file length.
 * 
 * @param filePath - Absolute path to the file to read
 * @param targetLine - 1-indexed line number to center the snippet on
 * @param contextLines - Number of lines to include before and after target (default: 2)
 * @returns A formatted string containing the snippet with line numbers, or an error message
 * 
 * @example
 * ```typescript
 * // Get 5 lines (2 before, line 10, 2 after) from a file
 * const snippet = extractSnippet('/path/to/file.js', 10);
 * // Returns:
 * //   8:  some code here
 * //   9:  more code
 * //  10:  target line content
 * //  11:  following code
 * //  12:  more following
 * 
 * // With custom context (3 before, line, 3 after = 7 lines total)
 * const snippet = extractSnippet('/path/to/file.js', 5, 3);
 * ```
 */
export function extractSnippet(
  filePath: string,
  targetLine: number,
  contextLines: number = 2
): string {
  // Validate input parameters
  if (targetLine < 1) {
    return `Error: targetLine must be a positive integer (got ${targetLine})`;
  }

  if (contextLines < 0) {
    return `Error: contextLines must be non-negative (got ${contextLines})`;
  }

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return `Error: File not found: ${filePath}`;
  }

  // Read file content
  let fileContent: string;
  try {
    fileContent = fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return `Error: Could not read file: ${errorMessage}`;
  }

  // Split into lines, handling different line endings
  const lines = fileContent.split(/\r?\n/);

  // Handle empty file (empty string produces [''], which has length 1)
  if (lines.length === 1 && lines[0] === '') {
    return `Error: File is empty: ${filePath}`;
  }

  // Handle line numbers beyond file length
  if (targetLine > lines.length) {
    return `Error: Target line ${targetLine} exceeds file length (${lines.length} lines): ${filePath}`;
  }

  // Calculate start and end lines (0-indexed for array access)
  const startLine = Math.max(0, targetLine - contextLines - 1);
  const endLine = Math.min(lines.length - 1, targetLine + contextLines - 1);

  // Build the snippet with line numbers
  const resultLines: string[] = [];
  const maxLineNumberWidth = String(lines.length).length;

  for (let i = startLine; i <= endLine; i++) {
    const lineNumber = i + 1; // Convert back to 1-indexed
    const lineContent = lines[i];

    // Format line number with padding
    const formattedLineNumber = String(lineNumber).padStart(maxLineNumberWidth, ' ');

    // Handle empty lines
    if (lineContent.trim() === '') {
      resultLines.push(`${formattedLineNumber}: (empty line)`);
    } else {
      resultLines.push(`${formattedLineNumber}: ${lineContent}`);
    }
  }

  return resultLines.join('\n');
}
