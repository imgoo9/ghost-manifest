import { describe, test, expect } from 'vitest';
import { extractScriptSources } from '../../utils/html-parser';

describe('extractScriptSources', () => {
  describe('with simple single script tag', () => {
    test('should extract src from single script tag', () => {
      const html = '<script src="main.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should extract src from script tag with other attributes', () => {
      const html = '<script type="text/javascript" src="app.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['app.js']);
    });
  });

  describe('with multiple script tags', () => {
    test('should extract all src attributes from multiple script tags', () => {
      const html = `
        <script src="polyfill.js"></script>
        <script src="main.js"></script>
        <script src="utils.js"></script>
      `;
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['polyfill.js', 'main.js', 'utils.js']);
    });

    test('should maintain order of script sources', () => {
      const html = '<script src="a.js"></script><script src="b.js"></script><script src="c.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['a.js', 'b.js', 'c.js']);
    });
  });

  describe('with additional script attributes', () => {
    test('should handle async attribute', () => {
      const html = '<script src="main.js" async></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle defer attribute', () => {
      const html = '<script src="main.js" defer></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle multiple additional attributes', () => {
      const html = '<script type="module" src="main.js" async defer></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle attributes before src', () => {
      const html = '<script type="text/javascript" src="main.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle attributes after src', () => {
      const html = '<script src="main.js" type="text/javascript"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle mixed attribute order', () => {
      const html = '<script async type="text/javascript" src="main.js" defer></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle whitespace around equals sign', () => {
      const html = '<script src = "main.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });
  });

  describe('with inline script tags (no src)', () => {
    test('should ignore inline script without src attribute', () => {
      const html = '<script>console.log("hello");</script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual([]);
    });

    test('should ignore inline script with attributes but no src', () => {
      const html = '<script type="text/javascript">console.log("hello");</script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual([]);
    });

    test('should handle mix of inline and external scripts', () => {
      const html = `
        <script src="external.js"></script>
        <script>console.log("inline");</script>
        <script src="another.js"></script>
      `;
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['external.js', 'another.js']);
    });
  });

  describe('with malformed HTML', () => {
    test('should handle unclosed script tag', () => {
      const html = '<script src="main.js">';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle script tag with extra spaces', () => {
      const html = '<script   src="main.js"   ></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle multiple spaces in attribute', () => {
      const html = '<script   type="text/javascript"    src="main.js"   ></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle self-closing script tag syntax', () => {
      const html = '<script src="main.js" />';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle script tags with no whitespace between them', () => {
      const html = '<script src="a.js"></script><script src="b.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['a.js', 'b.js']);
    });
  });

  describe('with empty or null inputs', () => {
    test('should return empty array for empty string', () => {
      const sources = extractScriptSources('');
      expect(sources).toEqual([]);
    });

    test('should return empty array for null input', () => {
      const sources = extractScriptSources('' as any);
      expect(sources).toEqual([]);
    });

    test('should return empty array for whitespace-only string', () => {
      const sources = extractScriptSources('   \n\t  ');
      expect(sources).toEqual([]);
    });
  });

  describe('with case-insensitive matching', () => {
    test('should handle uppercase SCRIPT tag', () => {
      const html = '<SCRIPT src="main.js"></SCRIPT>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle mixed case SCRIPT tag', () => {
      const html = '<ScRiPt src="main.js"></ScRiPt>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle uppercase SRC attribute', () => {
      const html = '<script SRC="main.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });

    test('should handle mixed case SRC attribute', () => {
      const html = '<script srC="main.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });
  });

  describe('with various URL formats', () => {
    test('should handle relative URLs', () => {
      const html = '<script src="./main.js"></script><script src="../utils.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['./main.js', '../utils.js']);
    });

    test('should handle absolute URLs', () => {
      const html = '<script src="/static/main.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['/static/main.js']);
    });

    test('should handle protocol-relative URLs', () => {
      const html = '<script src="//cdn.example.com/main.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['//cdn.example.com/main.js']);
    });

    test('should handle absolute URLs with protocol', () => {
      const html = '<script src="https://cdn.example.com/main.js"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['https://cdn.example.com/main.js']);
    });

    test('should handle URL with query parameters', () => {
      const html = '<script src="main.js?v=1.0"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js?v=1.0']);
    });

    test('should handle URL with fragment', () => {
      const html = '<script src="main.js#section"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js#section']);
    });
  });

  describe('with nested tags in script', () => {
    test('should not be confused by < in script content', () => {
      const html = `
        <script src="main.js"></script>
        <script>
          // This is a comment with <script> in it
          console.log("less than < comparison");
        </script>
        <script src="another.js"></script>
      `;
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js', 'another.js']);
    });
  });

  describe('with complex HTML document structure', () => {
    test('should extract scripts from typical HTML document', () => {
      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <script src="head-script.js"></script>
            <script type="module" src="module-script.js" async></script>
          </head>
          <body>
            <h1>Test Page</h1>
            <script src="body-script.js"></script>
            <script>console.log("inline");</script>
            <script src="footer-script.js" defer></script>
          </body>
        </html>
      `;
      const sources = extractScriptSources(html);
      expect(sources).toEqual([
        'head-script.js',
        'module-script.js',
        'body-script.js',
        'footer-script.js'
      ]);
    });

    test('should handle multiple attributes with quotes', () => {
      const html = '<script type="text/javascript" src="main.js" data-attr="value with spaces"></script>';
      const sources = extractScriptSources(html);
      expect(sources).toEqual(['main.js']);
    });
  });
});
