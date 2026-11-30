import path from 'path';

/**
 * Resolves a relative path within an extension directory.
 * 
 * Handles both relative and absolute paths:
 * - Relative paths (starting with "./" or "../") are resolved relative to baseDir
 * - Absolute paths are returned as-is
 * - Paths with multiple "../" segments are normalized
 * - Empty strings return the baseDir
 * 
 * @param baseDir - The absolute path to the extension root directory
 * @param relativePath - The path to resolve (relative or absolute)
 * @returns The absolute resolved path
 * 
 * @example
 * ```typescript
 * // Simple relative path
 * resolvePath('/ext', 'bg.js');           // '/ext/bg.js'
 * 
 * // Relative path with "./" prefix
 * resolvePath('/ext', './bg.js');         // '/ext/bg.js'
 * 
 * // Relative path with "../" segments
 * resolvePath('/ext/sub', '../scripts/bg.js');  // '/ext/scripts/bg.js'
 * 
 * // Absolute path (returned as-is)
 * resolvePath('/ext', '/other/bg.js');    // '/other/bg.js'
 * 
 * // Nested "../" segments
 * resolvePath('/ext/a/b', '../../bg.js'); // '/ext/bg.js'
 * 
 * // Path normalization
 * resolvePath('/ext', 'scripts/../bg.js'); // '/ext/bg.js'
 * 
 * // Empty string
 * resolvePath('/ext', '');                // '/ext'
 * ```
 */
export function resolvePath(baseDir: string, relativePath: string): string {
  // Handle empty string - return baseDir
  if (relativePath === '') {
    return baseDir;
  }
  
  // Handle absolute paths - return as-is
  if (path.isAbsolute(relativePath)) {
    return relativePath;
  }
  
  // Resolve relative path using path.resolve (normalizes ../ and ./)
  return path.resolve(baseDir, relativePath);
}
