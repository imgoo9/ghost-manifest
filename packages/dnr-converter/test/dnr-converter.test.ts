import { describe, it, expect, beforeEach } from 'vitest';
import { convertMatchPattern, matchesMatchPattern, matchesUrlFilter, convertListener, convertManifest } from '../src/index';
import * as fc from 'fast-check';

describe('convertMatchPattern', () => {
  it('converts simple https pattern', () => {
    const result = convertMatchPattern('https://*.google.com/*');
    expect(result.urlFilter).toBe('||google.com/');
    expect(result.schemes).toEqual(['https']);
  });

  it('converts http pattern', () => {
    const result = convertMatchPattern('http://example.com/api/*');
    expect(result.urlFilter).toBe('||example.com/api/');
    expect(result.schemes).toEqual(['http']);
  });

  it('converts wildcard scheme pattern', () => {
    const result = convertMatchPattern('*://*.example.com/*');
    expect(result.urlFilter).toBe('||example.com/');
    expect(result.schemes).toEqual(['http', 'https']);
  });

  it('converts single host pattern', () => {
    const result = convertMatchPattern('*://example.com/*');
    expect(result.urlFilter).toBe('||example.com/');
  });

  it('converts complex path pattern', () => {
    const result = convertMatchPattern('*://*.googleusercontent.com/proxy/*');
    expect(result.urlFilter).toBe('||googleusercontent.com/proxy/');
  });
});

describe('matchesMatchPattern', () => {
  it('matches exact pattern', () => {
    expect(matchesMatchPattern('https://www.google.com/', '*://*.google.com/*')).toBe(true);
  });

  it('matches wildcard host', () => {
    expect(matchesMatchPattern('https://mail.google.com/', '*://*.google.com/*')).toBe(true);
  });

  it('does not match wrong host', () => {
    expect(matchesMatchPattern('https://www.yahoo.com/', '*://*.google.com/*')).toBe(false);
  });

  it('matches path', () => {
    expect(matchesMatchPattern('https://www.google.com/search?q=test', '*://*.google.com/*')).toBe(true);
  });

  it('matches http and https', () => {
    expect(matchesMatchPattern('http://example.com/', '*://example.com/*')).toBe(true);
    expect(matchesMatchPattern('https://example.com/', '*://example.com/*')).toBe(true);
  });
});

describe('matchesUrlFilter', () => {
  it('matches host prefix', () => {
    expect(matchesUrlFilter('https://www.google.com/', '||google.com/')).toBe(true);
  });

  it('matches subdomain', () => {
    expect(matchesUrlFilter('https://mail.google.com/', '||google.com/')).toBe(true);
  });

  it('does not match different host', () => {
    expect(matchesUrlFilter('https://www.yahoo.com/', '||google.com/')).toBe(false);
  });

  it('matches with path', () => {
    expect(matchesUrlFilter('https://www.google.com/search?q=test', '||google.com/')).toBe(true);
  });
});

describe('convertListener', () => {
  it('converts simple cancel listener', () => {
    const meta = {
      eventName: 'onBeforeRequest',
      urlPatterns: ['*://*.googleusercontent.com/proxy/*'],
      resourceTypes: ['image'],
      extraInfoSpec: ['blocking'],
      returnBehaviors: ['cancel'],
      conditions: []
    };
    
    const result = convertListener(meta);
    expect(result.rules.length).toBe(1);
    expect(result.rules[0].action.type).toBe('block');
    expect(result.rules[0].condition.urlFilter).toBe('||googleusercontent.com/proxy/');
    expect(result.rules[0].condition.resourceTypes).toContain('image');
  });

  it('converts listener with urlNotContains condition', () => {
    const meta = {
      eventName: 'onBeforeRequest',
      urlPatterns: ['*://*.googleusercontent.com/proxy/*'],
      resourceTypes: ['image'],
      extraInfoSpec: ['blocking'],
      returnBehaviors: ['cancel'],
      conditions: [
        { kind: 'urlNotContains', value: 'safe-img-pbza' }
      ]
    };
    
    const result = convertListener(meta);
    expect(result.rules.length).toBe(2); // block rule + allow rule for urlNotContains
    const allowRule = result.rules.find(r => r.action.type === 'allow');
    expect(allowRule).toBeDefined();
    expect(allowRule!.condition.urlFilter).toBe('safe-img-pbza');
  });

  it('converts listener with headerContains condition', () => {
    const meta = {
      eventName: 'onBeforeRequest',
      urlPatterns: ['*://*.googleusercontent.com/proxy/*'],
      resourceTypes: ['image'],
      extraInfoSpec: ['blocking'],
      returnBehaviors: ['cancel'],
      conditions: [
        { kind: 'headerContains', header: 'referer', value: '//mail.google.com/' }
      ]
    };
    
    const result = convertListener(meta);
    expect(result.rules[0].condition.initiatorDomains).toContain('mail.google.com');
  });

  it('converts listener with resourceType condition', () => {
    const meta = {
      eventName: 'onBeforeRequest',
      urlPatterns: ['*://*.example.com/*'],
      resourceTypes: [],
      extraInfoSpec: ['blocking'],
      returnBehaviors: ['cancel'],
      conditions: [
        { kind: 'resourceType', value: 'image' }
      ]
    };
    
    const result = convertListener(meta);
    expect(result.rules[0].condition.resourceTypes).toContain('image');
  });

  it('does not emit requestHeaders when headerContains converted to initiatorDomains', () => {
    const meta = {
      eventName: 'onBeforeRequest',
      urlPatterns: ['*://*.googleusercontent.com/proxy/*'],
      resourceTypes: ['image'],
      extraInfoSpec: ['blocking'],
      returnBehaviors: ['cancel'],
      conditions: [
        { kind: 'headerContains', header: 'referer', value: '//mail.google.com/' }
      ]
    };
    
    const result = convertListener(meta);
    expect(result.rules[0].condition.initiatorDomains).toContain('mail.google.com');
    expect(result.rules[0].condition.requestHeaders).toBeUndefined();
  });

  it('returns needsAgent for modifyHeaders with dynamic classification', () => {
    const meta = {
      eventName: 'onBeforeSendHeaders',
      urlPatterns: ['*://*.example.com/*'],
      resourceTypes: ['xmlhttprequest'],
      extraInfoSpec: ['requestHeaders'],
      returnBehaviors: ['modifyHeaders'],
      conditions: [
        { kind: 'headerContains', header: 'referer', value: '//mail.google.com/' }
      ]
    };
    
    const result = convertListener(meta);
    expect(result.needsAgent.length).toBe(1);
    expect(result.needsAgent[0].reason).toBe('modifyHeaders with dynamic header rewrite');
    expect(result.rules.length).toBe(0);
  });
});

describe('convertManifest', () => {
  it('converts basic MV2 manifest', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test Extension',
      version: '1.0.0',
      permissions: ['storage']
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.manifest.manifest_version).toBe(3);
    expect(result.manifest.name).toBe('Test Extension');
  });

  it('converts background scripts to service worker', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test',
      version: '1.0.0',
      background: {
        scripts: ['bg.js'],
        persistent: false
      }
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.manifest.background).toEqual({ service_worker: 'bg.js' });
  });

  it('marks multiple background scripts as needing agent', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test',
      version: '1.0.0',
      background: {
        scripts: ['a.js', 'b.js'],
        persistent: false
      }
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.needsAgent.length).toBe(1);
    expect(result.needsAgent[0].reason).toBe('multiple background scripts');
  });

  it('converts browserAction to action', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test',
      version: '1.0.0',
      browserAction: { default_title: 'Test' }
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.manifest.action).toEqual({ default_title: 'Test' });
  });

  it('adds enabled: true to rule_resources', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test',
      version: '1.0.0',
      permissions: ['webRequest', 'webRequestBlocking']
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.manifest.declarative_net_request!.rule_resources[0].enabled).toBe(true);
  });

  it('moves host patterns from permissions to host_permissions (PixelBlock case)', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'PixelBlock',
      version: '0.0.17',
      permissions: [
        '*://*.googleusercontent.com/proxy/*', 'webRequest', 'webRequestBlocking'
      ]
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.manifest.permissions).not.toContain('*://*.googleusercontent.com/proxy/*');
    expect(result.manifest.permissions).toContain('declarativeNetRequestWithHostAccess');
    expect(result.manifest.host_permissions).toContain('*://*.googleusercontent.com/proxy/*');
  });

  it('moves all host patterns from permissions to host_permissions', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test',
      version: '1.0.0',
      permissions: [
        '*://*.example.com/*', '*://*.test.org/*', 'storage', 'webRequest', 'webRequestBlocking'
      ]
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.manifest.permissions).not.toContain('*://*.example.com/*');
    expect(result.manifest.permissions).not.toContain('*://*.test.org/*');
    expect(result.manifest.host_permissions).toContain('*://*.example.com/*');
    expect(result.manifest.host_permissions).toContain('*://*.test.org/*');
    expect(result.manifest.host_permissions).not.toContain('storage');
  });

  it('keeps content script matches in host_permissions separately from host patterns', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test',
      version: '1.0.0',
      permissions: ['webRequest', 'webRequestBlocking'],
      content_scripts: [
        {
          matches: ['*://mail.google.com/*'],
          js: ['cs.js']
        }
      ]
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.manifest.host_permissions).toContain('*://mail.google.com/*');
  });

  it('converts web_accessible_resources string array to object with content script matches', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test',
      version: '1.0.0',
      permissions: ['webRequest', 'webRequestBlocking'],
      content_scripts: [
        {
          matches: ['*://mail.google.com/*'],
          js: ['cs.js']
        }
      ],
      web_accessible_resources: ['scripts/*.js', 'images/*.png', 'styles/*.css']
    } as any;
    
    const result = convertManifest(mv2);
    expect(Array.isArray(result.manifest.web_accessible_resources)).toBe(true);
    const wares = result.manifest.web_accessible_resources![0];
    expect(wares.resources).toEqual(['scripts/*.js', 'images/*.png', 'styles/*.css']);
    expect(wares.matches).toEqual(['*://mail.google.com/*']);
  });

  it('converts web_accessible_resources with content script matches when available', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'PixelBlock',
      version: '0.0.17',
      permissions: ['webRequest', 'webRequestBlocking'],
      content_scripts: [
        {
          matches: ['*://mail.google.com/*'],
          js: ['cs.js']
        }
      ],
      web_accessible_resources: ['scripts/*.js', 'images/*.png', 'styles/*.css']
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.manifest.web_accessible_resources).toBeDefined();
    const wares = result.manifest.web_accessible_resources![0];
    expect(wares.resources).toEqual(['scripts/*.js', 'images/*.png', 'styles/*.css']);
    expect(wares.matches).toEqual(['*://mail.google.com/*']);
  });

  it('does not emit needsAgent for declarativeNetRequest when rules are properly configured', () => {
    const mv2 = {
      manifest_version: 2,
      name: 'Test',
      version: '1.0.0',
      permissions: ['webRequest', 'webRequestBlocking']
    } as any;
    
    const result = convertManifest(mv2);
    expect(result.needsAgent).toEqual([]);
  });
});

describe('fast-check properties', () => {
  it('matchesMatchPattern and matchesUrlFilter equivalence for host-wildcard patterns', () => {
    const hosts = ['example.com', 'google.com', 'test.org'];
    const paths = ['/', '/api', '/search?q=test'];
    
    for (const host of hosts) {
      for (const path of paths) {
        for (const scheme of ['http', 'https']) {
          const pattern = `${scheme}://*.${host}/*`;
          const url = `${scheme}://www.${host}${path}`;
          
          const urlFilter = convertMatchPattern(pattern).urlFilter;
          const matchPatternResult = matchesMatchPattern(url, pattern);
          const matchUrlFilterResult = matchesUrlFilter(url, urlFilter);
          
          expect(matchPatternResult).toBe(matchUrlFilterResult);
        }
      }
    }
  });

  it('convertListener never returns a rule with an empty condition', () => {
    const result = fc.property(fc.array(fc.string()), (urlPatterns) => {
      const meta: ListenerMetadata = {
        eventName: 'onBeforeRequest',
        urlPatterns: urlPatterns,
        resourceTypes: ['image'],
        extraInfoSpec: ['blocking'],
        returnBehaviors: ['cancel'],
        conditions: []
      };
      
      const conversion = convertListener(meta);
      return conversion.rules.every(rule => {
        const cond = rule.condition;
        // Condition should not be empty object
        if (Object.keys(cond).length === 0) return false;
        // urlFilter should not be undefined or null
        if (cond.urlFilter === undefined || cond.urlFilter === null) return false;
        return true;
      });
    });
    
    fc.assert(result, { numRuns: 100 });
  });
});
