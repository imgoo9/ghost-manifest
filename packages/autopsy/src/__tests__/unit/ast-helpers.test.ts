import { describe, test, expect } from 'vitest';
import type * as ESTree from 'estree';
import { resolveMemberChain, isChromeAPICall } from '../../utils/ast-helpers';

/**
 * Helper function to create a simple Identifier node
 */
function createIdentifier(name: string): ESTree.Identifier {
  return {
    type: 'Identifier',
    name
  };
}

/**
 * Helper function to create a MemberExpression node
 */
function createMemberExpression(
  object: ESTree.Node,
  property: ESTree.Node,
  computed: boolean = false
): ESTree.MemberExpression {
  return {
    type: 'MemberExpression',
    object,
    property,
    computed
  };
}

/**
 * Helper function to create a CallExpression node
 */
function createCallExpression(callee: ESTree.Node, args: ESTree.Expression[] = []): ESTree.CallExpression {
  return {
    type: 'CallExpression',
    callee,
    arguments: args,
    optional: false
  };
}

/**
 * Helper function to create a Literal node
 */
function createLiteral(value: string | number | boolean | null): ESTree.Literal {
  return {
    type: 'Literal',
    value,
    raw: String(value)
  };
}

describe('resolveMemberChain', () => {
  describe('with simple identifiers', () => {
    test('should return single identifier name', () => {
      const node: ESTree.Identifier = {
        type: 'Identifier',
        name: 'chrome'
      };
      
      const result = resolveMemberChain(node);
      expect(result).toEqual(['chrome']);
    });

    test('should handle identifier with different names', () => {
      const node: ESTree.Identifier = {
        type: 'Identifier',
        name: 'runtime'
      };
      
      const result = resolveMemberChain(node);
      expect(result).toEqual(['runtime']);
    });
  });

  describe('with member expressions', () => {
    test('should resolve two-level member expression', () => {
      // chrome.webRequest
      const node = createMemberExpression(
        createIdentifier('chrome'),
        createIdentifier('webRequest')
      );
      
      const result = resolveMemberChain(node);
      expect(result).toEqual(['chrome', 'webRequest']);
    });

    test('should resolve three-level member expression', () => {
      // chrome.webRequest.onBeforeSendHeaders
      const webRequest = createMemberExpression(
        createIdentifier('chrome'),
        createIdentifier('webRequest')
      );
      const node = createMemberExpression(
        webRequest,
        createIdentifier('onBeforeSendHeaders')
      );
      
      const result = resolveMemberChain(node);
      expect(result).toEqual(['chrome', 'webRequest', 'onBeforeSendHeaders']);
    });

    test('should resolve deep member expression (4 levels)', () => {
      // chrome.webRequest.onBeforeSendHeaders.addListener
      const webRequest = createMemberExpression(
        createIdentifier('chrome'),
        createIdentifier('webRequest')
      );
      const onBeforeSendHeaders = createMemberExpression(
        webRequest,
        createIdentifier('onBeforeSendHeaders')
      );
      const node = createMemberExpression(
        onBeforeSendHeaders,
        createIdentifier('addListener')
      );
      
      const result = resolveMemberChain(node);
      expect(result).toEqual(['chrome', 'webRequest', 'onBeforeSendHeaders', 'addListener']);
    });

    test('should resolve 5-level member expression', () => {
      // chrome.webRequest.onBeforeSendHeaders.addListener.somethingElse
      const chain = createMemberExpression(
        createIdentifier('chrome'),
        createIdentifier('webRequest')
      );
      const level3 = createMemberExpression(
        chain,
        createIdentifier('onBeforeSendHeaders')
      );
      const level4 = createMemberExpression(
        level3,
        createIdentifier('addListener')
      );
      const node = createMemberExpression(
        level4,
        createIdentifier('somethingElse')
      );
      
      const result = resolveMemberChain(node);
      expect(result).toEqual(['chrome', 'webRequest', 'onBeforeSendHeaders', 'addListener', 'somethingElse']);
    });
  });

  describe('with non-member-expression nodes', () => {
    test('should return null for CallExpression', () => {
      // chrome.webRequest.onBeforeSendHeaders.addListener(callback)
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createIdentifier('chrome'),
            createIdentifier('webRequest')
          ),
          createIdentifier('onBeforeSendHeaders')
        ),
        createIdentifier('addListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = resolveMemberChain(node);
      expect(result).toBeNull();
    });

    test('should return null for BinaryExpression', () => {
      const node: ESTree.BinaryExpression = {
        type: 'BinaryExpression',
        left: createIdentifier('a'),
        right: createIdentifier('b'),
        operator: '+'
      };
      
      const result = resolveMemberChain(node);
      expect(result).toBeNull();
    });

    test('should return null for FunctionDeclaration', () => {
      const node: ESTree.FunctionDeclaration = {
        type: 'FunctionDeclaration',
        id: createIdentifier('test'),
        params: [],
        body: {
          type: 'BlockStatement',
          body: []
        },
        generator: false,
        async: false
      };
      
      const result = resolveMemberChain(node);
      expect(result).toBeNull();
    });

    test('should return null for empty object expression', () => {
      const node: ESTree.ObjectExpression = {
        type: 'ObjectExpression',
        properties: []
      };
      
      const result = resolveMemberChain(node);
      expect(result).toBeNull();
    });
  });

  describe('with computed member expressions', () => {
    test('should return null for computed member expression (bracket notation)', () => {
      // chrome['webRequest']
      const node = createMemberExpression(
        createIdentifier('chrome'),
        createLiteral('webRequest'),
        true // computed = true
      );
      
      const result = resolveMemberChain(node);
      expect(result).toBeNull();
    });

    test('should return null for mixed computed and static member expressions', () => {
      // chrome['webRequest'].onBeforeSendHeaders
      const computed = createMemberExpression(
        createIdentifier('chrome'),
        createLiteral('webRequest'),
        true
      );
      const node = createMemberExpression(
        computed,
        createIdentifier('onBeforeSendHeaders')
      );
      
      const result = resolveMemberChain(node);
      expect(result).toBeNull();
    });
  });
});

describe('isChromeAPICall', () => {
  describe('with matching patterns', () => {
    test('should match chrome.webRequest.onBeforeRequest.addListener', () => {
      // chrome.webRequest.onBeforeRequest.addListener(callback, filters, options)
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createIdentifier('chrome'),
            createIdentifier('webRequest')
          ),
          createIdentifier('onBeforeRequest')
        ),
        createIdentifier('addListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeRequest', 'addListener');
      expect(result).toBe(true);
    });

    test('should match chrome.webRequest.onBeforeSendHeaders.addListener', () => {
      // chrome.webRequest.onBeforeSendHeaders.addListener(callback, filters, options)
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createIdentifier('chrome'),
            createIdentifier('webRequest')
          ),
          createIdentifier('onBeforeSendHeaders')
        ),
        createIdentifier('addListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
      expect(result).toBe(true);
    });

    test('should match chrome.webRequest.onHeadersReceived.addListener', () => {
      // chrome.webRequest.onHeadersReceived.addListener(callback, filters, options)
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createIdentifier('chrome'),
            createIdentifier('webRequest')
          ),
          createIdentifier('onHeadersReceived')
        ),
        createIdentifier('addListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onHeadersReceived', 'addListener');
      expect(result).toBe(true);
    });

    test('should match chrome.webRequest.onAuthRequired.addListener', () => {
      // chrome.webRequest.onAuthRequired.addListener(callback, filters, options)
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createIdentifier('chrome'),
            createIdentifier('webRequest')
          ),
          createIdentifier('onAuthRequired')
        ),
        createIdentifier('addListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onAuthRequired', 'addListener');
      expect(result).toBe(true);
    });

    test('should match chrome.extension.getBackgroundPage', () => {
      // chrome.extension.getBackgroundPage()
      const callee = createMemberExpression(
        createMemberExpression(
          createIdentifier('chrome'),
          createIdentifier('extension')
        ),
        createIdentifier('getBackgroundPage')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'extension', 'getBackgroundPage', 'getBackgroundPage');
      expect(result).toBe(true);
    });

    test('should match chrome.extension.getURL', () => {
      // chrome.extension.getURL()
      const callee = createMemberExpression(
        createMemberExpression(
          createIdentifier('chrome'),
          createIdentifier('extension')
        ),
        createIdentifier('getURL')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'extension', 'getURL', 'getURL');
      expect(result).toBe(true);
    });

    test('should match chrome.extension.sendMessage', () => {
      // chrome.extension.sendMessage()
      const callee = createMemberExpression(
        createMemberExpression(
          createIdentifier('chrome'),
          createIdentifier('extension')
        ),
        createIdentifier('sendMessage')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'extension', 'sendMessage', 'sendMessage');
      expect(result).toBe(true);
    });

    test('should match chrome.extension.onMessage', () => {
      // chrome.extension.onMessage
      const callee = createMemberExpression(
        createMemberExpression(
          createIdentifier('chrome'),
          createIdentifier('extension')
        ),
        createIdentifier('onMessage')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'extension', 'onMessage', 'onMessage');
      expect(result).toBe(true);
    });
  });

  describe('with non-matching patterns', () => {
    test('should return false for non-CallExpression node', () => {
      const node: ESTree.Identifier = {
        type: 'Identifier',
        name: 'chrome'
      };
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
      expect(result).toBe(false);
    });

    test('should return false for wrong namespace', () => {
      // chrome.runtime.sendMessage (wrong namespace)
      const callee = createMemberExpression(
        createMemberExpression(
          createIdentifier('chrome'),
          createIdentifier('runtime')
        ),
        createIdentifier('sendMessage')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'sendMessage', 'sendMessage');
      expect(result).toBe(false);
    });

    test('should return false for wrong API name', () => {
      // chrome.webRequest.onBeforeRequest (wrong API)
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createIdentifier('chrome'),
            createIdentifier('webRequest')
          ),
          createIdentifier('onBeforeRequest')
        ),
        createIdentifier('addListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
      expect(result).toBe(false);
    });

    test('should return false for wrong method name', () => {
      // chrome.webRequest.onBeforeSendHeaders.removeListener (wrong method)
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createIdentifier('chrome'),
            createIdentifier('webRequest')
          ),
          createIdentifier('onBeforeSendHeaders')
        ),
        createIdentifier('removeListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
      expect(result).toBe(false);
    });

    test('should return false for incomplete chain (3 levels)', () => {
      // chrome.webRequest.onBeforeSendHeaders (missing addListener)
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createIdentifier('chrome'),
            createIdentifier('webRequest')
          ),
          createIdentifier('onBeforeSendHeaders')
        ),
        createIdentifier('someProperty')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
      expect(result).toBe(false);
    });

    test('should return false for 5-level chain', () => {
      // chrome.webRequest.onBeforeSendHeaders.addListener.something
      const callee = createMemberExpression(
        createMemberExpression(
          createMemberExpression(
            createMemberExpression(
              createIdentifier('chrome'),
              createIdentifier('webRequest')
            ),
            createIdentifier('onBeforeSendHeaders')
          ),
          createIdentifier('addListener')
        ),
        createIdentifier('something')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
      expect(result).toBe(false);
    });

    test('should return false for non-chrome namespace', () => {
      // window.chrome.webRequest.onBeforeSendHeaders.addListener
      const chain = createMemberExpression(
        createIdentifier('window'),
        createIdentifier('chrome')
      );
      const namespaceChain = createMemberExpression(
        chain,
        createIdentifier('webRequest')
      );
      const apiChain = createMemberExpression(
        namespaceChain,
        createIdentifier('onBeforeSendHeaders')
      );
      const callee = createMemberExpression(
        apiChain,
        createIdentifier('addListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
      expect(result).toBe(false);
    });

    test('should return false for computed member expression', () => {
      // chrome['webRequest'].onBeforeSendHeaders.addListener
      const computed = createMemberExpression(
        createIdentifier('chrome'),
        createLiteral('webRequest'),
        true
      );
      const namespaceChain = createMemberExpression(
        computed,
        createIdentifier('onBeforeSendHeaders')
      );
      const callee = createMemberExpression(
        namespaceChain,
        createIdentifier('addListener')
      );
      const node: ESTree.CallExpression = createCallExpression(callee);
      
      const result = isChromeAPICall(node, 'webRequest', 'onBeforeSendHeaders', 'addListener');
      expect(result).toBe(false);
    });
  });
});
