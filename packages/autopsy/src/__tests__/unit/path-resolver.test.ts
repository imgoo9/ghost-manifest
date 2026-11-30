import { describe, test, expect } from 'vitest';
import { resolvePath } from '../../utils/path-resolver';

describe('resolvePath', () => {
  describe('with simple relative path', () => {
    test('should resolve simple filename to extension root', () => {
      const baseDir = '/ext';
      const relativePath = 'bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/bg.js');
    });

    test('should resolve filename with different name', () => {
      const baseDir = '/home/user/extension';
      const relativePath = 'content.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/home/user/extension/content.js');
    });
  });

  describe('with "./" prefix', () => {
    test('should handle "./" prefix for file', () => {
      const baseDir = '/ext';
      const relativePath = './bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/bg.js');
    });

    test('should handle "./" prefix for nested file', () => {
      const baseDir = '/ext';
      const relativePath = './scripts/main.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/scripts/main.js');
    });
  });

  describe('with "../" segments', () => {
    test('should resolve one "../" segment from subdirectory', () => {
      const baseDir = '/ext/sub';
      const relativePath = '../bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/bg.js');
    });

    test('should resolve "../" with filename from subdirectory', () => {
      const baseDir = '/ext/sub';
      const relativePath = '../scripts/bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/scripts/bg.js');
    });

    test('should resolve nested "../" segments', () => {
      const baseDir = '/ext/a/b/c';
      const relativePath = '../../bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/a/bg.js');
    });

    test('should resolve multiple "../" segments crossing multiple directories', () => {
      const baseDir = '/ext/a/b';
      const relativePath = '../c/../bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/a/bg.js');
    });
  });

  describe('with absolute paths', () => {
    test('should return absolute path as-is', () => {
      const baseDir = '/ext';
      const relativePath = '/other/bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/other/bg.js');
    });

    test('should return different absolute path as-is', () => {
      const baseDir = '/home/user/extension';
      const relativePath = '/var/data/file.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/var/data/file.js');
    });
  });

  describe('with nested "../" segments', () => {
    test('should handle two "../" segments from deep subdirectory', () => {
      const baseDir = '/ext/deep/nested/path';
      const relativePath = '../../bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/deep/bg.js');
    });

    test('should handle three "../" segments to root', () => {
      const baseDir = '/ext/a/b/c';
      const relativePath = '../../../bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/bg.js');
    });

    test('should handle mixed "../" with file path', () => {
      const baseDir = '/ext/src/utils/helpers';
      const relativePath = '../../scripts/bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/src/scripts/bg.js');
    });
  });

  describe('with empty string path', () => {
    test('should return baseDir for empty string', () => {
      const baseDir = '/ext';
      const relativePath = '';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext');
    });

    test('should return baseDir with trailing slash for empty string', () => {
      const baseDir = '/ext/';
      const relativePath = '';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/');
    });
  });

  describe('with path normalization', () => {
    test('should normalize "scripts/../bg.js" to "bg.js"', () => {
      const baseDir = '/ext';
      const relativePath = 'scripts/../bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/bg.js');
    });

    test('should normalize complex path with multiple "../" and "./"', () => {
      const baseDir = '/ext';
      const relativePath = 'a/b/../../c/./bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/c/bg.js');
    });

    test('should normalize nested "../" with filename in middle', () => {
      const baseDir = '/ext/src';
      const relativePath = '../lib/./utils.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext/lib/utils.js');
    });
  });

  describe('with special characters in paths', () => {
    test('should handle paths with spaces', () => {
      const baseDir = '/ext folder';
      const relativePath = 'bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext folder/bg.js');
    });

    test('should handle paths with hyphens', () => {
      const baseDir = '/ext-folder';
      const relativePath = 'bg.js';
      const result = resolvePath(baseDir, relativePath);
      
      expect(result).toBe('/ext-folder/bg.js');
    });
  });
});
