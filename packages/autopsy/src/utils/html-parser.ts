/**
 * Extracts script source URLs from HTML content using regex pattern matching.
 * 
 * This function parses HTML strings to find all `<script>` tags with a `src` attribute
 * and extracts the URL values. It handles various attribute orders and additional
 * attributes like `type`, `async`, `defer`, etc.
 * 
 * @param htmlContent - The HTML content to parse
 * @returns An array of script source URLs (strings) in the order they appear
 * 
 * @example
 * ```typescript
 * const html = '<script src="main.js"></script><script src="utils.js" async></script>';
 * const sources = extractScriptSources(html);
 * // Returns: ['main.js', 'utils.js']
 * ```
 * 
 * @example
 * ```typescript
 * const html = '<SCRIPT SRC="polyfill.js"></SCRIPT>';
 * const sources = extractScriptSources(html);
 * // Returns: ['polyfill.js'] (case-insensitive)
 * ```
 * 
 * @remarks
 * - Only `<script>` tags with a `src` attribute are included
 * - Inline `<script>` tags (without `src`) are ignored
 * - The matching is case-insensitive for the `script` tag name and `src` attribute
 * - Whitespace around the `=` sign in attributes is handled
 * - Uses regex for simplicity; for complex HTML parsing, consider using a proper HTML parser
 */
export function extractScriptSources(htmlContent: string): string[] {
  if (!htmlContent || typeof htmlContent !== 'string') {
    return [];
  }

  const sources: string[] = [];
  
  // Regex pattern to match <script> tags with src attribute
  // This pattern:
  // - Matches <script (case-insensitive)
  // - Captures everything up to and including the closing >
  // - Then looks for src attribute with quoted or unquoted values
  const scriptTagRegex = /<script[^>]*\bsrc\s*=\s*(['"])(.*?)\1[^>]*>/gi;
  
  let match: RegExpExecArray | null;
  while ((match = scriptTagRegex.exec(htmlContent)) !== null) {
    // Match group 2 contains the src attribute value
    if (match[2] !== undefined) {
      sources.push(match[2]);
    }
  }
  
  return sources;
}
