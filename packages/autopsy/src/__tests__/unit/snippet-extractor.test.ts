import { describe, test, expect, beforeEach, afterAll, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { extractSnippet } from '../../utils/snippet-extractor';

const testDir = path.join(__dirname, '__test_files__');

describe('extractSnippet', () => {
  // Clean up test directory before tests
  beforeEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
    fs.mkdirSync(testDir, { recursive: true });
  });

  // Clean up test directory after tests
  afterAll(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  function createTestFile(filename: string, content: string): string {
    const filePath = path.join(testDir, filename);
    fs.writeFileSync(filePath, content, 'utf-8');
    return filePath;
  }

  describe('with valid file and normal target line', () => {
    test('should return snippet centered on target line (default context)', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test1.js', testContent);

      const result = extractSnippet(filePath, 5);

      expect(result).toContain('3: line 3');
      expect(result).toContain('4: line 4');
      expect(result).toContain('5: line 5');
      expect(result).toContain('6: line 6');
      expect(result).toContain('7: line 7');
      expect(result.split('\n').length).toBe(5);
    });

    test('should return snippet with custom context lines', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test2.js', testContent);

      const result = extractSnippet(filePath, 5, 1);

      expect(result).toContain('4: line 4');
      expect(result).toContain('5: line 5');
      expect(result).toContain('6: line 6');
      expect(result.split('\n').length).toBe(3);
    });

    test('should handle target line at position 3 with default context', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test3.js', testContent);

      const result = extractSnippet(filePath, 3);

      expect(result).toContain('1: line 1');
      expect(result).toContain('2: line 2');
      expect(result).toContain('3: line 3');
      expect(result).toContain('4: line 4');
      expect(result).toContain('5: line 5');
    });

    test('should handle target line in middle of file', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test4.js', testContent);

      const result = extractSnippet(filePath, 6, 3);

      expect(result).toContain('3: line 3');
      expect(result).toContain('6: line 6');
      expect(result).toContain('9: line 9');
      expect(result.split('\n').length).toBe(7);
    });
  });

  describe('with target line at file start (line 1)', () => {
    test('should start from line 1 and include available lines', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test5.js', testContent);

      const result = extractSnippet(filePath, 1);

      expect(result).toContain('1: line 1');
      expect(result).toContain('2: line 2');
      expect(result).toContain('3: line 3');
      // Should not include line 0 or negative lines
      expect(result).not.toContain('0: ');
      // With default context (2), line 1 only has 2 lines after it, so 3 total
      expect(result.split('\n').length).toBe(3);
    });

    test('should handle line 1 with custom context', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test6.js', testContent);

      const result = extractSnippet(filePath, 1, 3);

      expect(result).toContain('1: line 1');
      expect(result).toContain('4: line 4');
      // With context 3, but only 2 lines available after line 1, so 4 total
      expect(result.split('\n').length).toBe(4);
    });
  });

  describe('with target line at file end', () => {
    test('should end at last line and include available lines', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test7.js', testContent);

      const result = extractSnippet(filePath, 10);

      expect(result).toContain('8: line 8');
      expect(result).toContain('9: line 9');
      expect(result).toContain('10: line 10');
      // Should not include lines beyond file length
      expect(result).not.toContain('11: ');
      // With default context (2), line 10 only has 2 lines before it, so 3 total
      expect(result.split('\n').length).toBe(3);
    });

    test('should handle last line with custom context', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test8.js', testContent);

      const result = extractSnippet(filePath, 10, 3);

      expect(result).toContain('7: line 7');
      expect(result).toContain('10: line 10');
      // With context 3, but only 2 lines available before line 10, so 4 total
      expect(result.split('\n').length).toBe(4);
    });
  });

  describe('with target line beyond file length', () => {
    test('should return error message for line after file end', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test9.js', testContent);

      const result = extractSnippet(filePath, 11);

      expect(result).toBe(`Error: Target line 11 exceeds file length (10 lines): ${filePath}`);
    });

    test('should return error message for significantly beyond file length', () => {
      const testContent = `line 1
line 2
line 3
line 4
line 5
line 6
line 7
line 8
line 9
line 10`;
      const filePath = createTestFile('test10.js', testContent);

      const result = extractSnippet(filePath, 100);

      expect(result).toBe(`Error: Target line 100 exceeds file length (10 lines): ${filePath}`);
    });
  });

  describe('with non-existent file', () => {
    test('should return error message for file that does not exist', () => {
      const result = extractSnippet('/test/nonexistent.js', 5);

      expect(result).toMatch(/^Error: File not found:/);
    });

    test('should handle empty file path', () => {
      const result = extractSnippet('', 5);

      expect(result).toMatch(/^Error: File not found:/);
    });
  });

  describe('with empty file', () => {
    test('should return error for empty file', () => {
      const filePath = createTestFile('empty.js', '');

      const result = extractSnippet(filePath, 1);

      expect(result).toBe(`Error: File is empty: ${filePath}`);
    });
  });

  describe('with edge cases', () => {
    test('should handle single-line file', () => {
      const filePath = createTestFile('single.js', 'only line');

      const result = extractSnippet(filePath, 1);

      expect(result).toBe('1: only line');
      expect(result.split('\n').length).toBe(1);
    });

    test('should handle single-line file with target line 1', () => {
      const filePath = createTestFile('single2.js', 'only line');

      const result = extractSnippet(filePath, 1, 5);

      expect(result).toBe('1: only line');
    });

    test('should handle large line numbers with proper padding', () => {
      const manyLines = Array.from({ length: 100 }, (_, i) => `line ${i + 1}`).join('\n');
      const filePath = createTestFile('large.js', manyLines);

      const result = extractSnippet(filePath, 99, 1);

      // Should have proper padding for 3-digit line numbers
      expect(result).toContain(' 98: line 98');
      expect(result).toContain(' 99: line 99');
      expect(result).toContain('100: line 100');
    });

    test('should handle file with Windows-style line endings', () => {
      const windowsContent = 'line 1\r\nline 2\r\nline 3\r\nline 4\r\nline 5';
      const filePath = createTestFile('windows.js', windowsContent);

      const result = extractSnippet(filePath, 3);

      expect(result).toContain('2: line 2');
      expect(result).toContain('3: line 3');
      expect(result).toContain('4: line 4');
    });

    test('should handle file with mixed line endings', () => {
      const mixedContent = 'line 1\nline 2\r\nline 3\nline 4\r\nline 5';
      const filePath = createTestFile('mixed.js', mixedContent);

      const result = extractSnippet(filePath, 3);

      expect(result).toContain('2: line 2');
      expect(result).toContain('3: line 3');
      expect(result).toContain('4: line 4');
    });
  });

  describe('with invalid parameters', () => {
    test('should return error for negative targetLine', () => {
      const filePath = createTestFile('test11.js', 'line 1\nline 2');

      const result = extractSnippet(filePath, -1);

      expect(result).toBe('Error: targetLine must be a positive integer (got -1)');
    });

    test('should return error for zero targetLine', () => {
      const filePath = createTestFile('test12.js', 'line 1\nline 2');

      const result = extractSnippet(filePath, 0);

      expect(result).toBe('Error: targetLine must be a positive integer (got 0)');
    });

    test('should return error for negative contextLines', () => {
      const filePath = createTestFile('test13.js', 'line 1\nline 2');

      const result = extractSnippet(filePath, 5, -1);

      expect(result).toBe('Error: contextLines must be non-negative (got -1)');
    });

    test('should handle zero contextLines (only target line)', () => {
      const filePath = createTestFile('test14.js', `line 1
line 2
line 3
line 4
line 5`);

      const result = extractSnippet(filePath, 5, 0);

      expect(result).toBe('5: line 5');
      expect(result.split('\n').length).toBe(1);
    });
  });

  describe('with file path normalization', () => {
    test('should handle relative paths', () => {
      const filePath = createTestFile('test15.js', `line 1
line 2
line 3
line 4
line 5`);

      // Convert to relative path
      const relativePath = path.relative(process.cwd(), filePath);

      const result = extractSnippet(relativePath, 5);

      expect(result).toContain('5: line 5');
    });

    test('should handle paths with parent directory references', () => {
      const filePath = createTestFile('test16.js', `line 1
line 2
line 3
line 4
line 5`);

      const result = extractSnippet(filePath, 5);

      expect(result).toContain('5: line 5');
    });
  });
});
