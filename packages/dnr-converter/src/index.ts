// dnr-converter: Convert MV2 chrome.webRequest to MV3 declarativeNetRequest

export interface DNRUrlFilterInfo {
  urlFilter: string;
  schemes?: string[];
  hosts?: string[];
}

export interface DNRCondition {
  resourceTypes?: string[];
  initiatorDomains?: string[];
  requestHeaders?: Array<{ header: string; regex?: string }>;
  urlFilter?: string;
  urlFilterIsRegex?: boolean;
  excludeUrlFilter?: string;
  excludeUrlFilterIsRegex?: boolean;
  domainType?: string;
  tabIds?: number[];
  excludeTabIds?: number[];
  period?: { startTime?: number; endTime?: number };
}

export interface DNRAction {
  type: 'block' | 'allow' | 'redirect' | 'upgradeScheme' | 'modifyHeaders';
  redirectUrl?: string;
  redirectUri?: string;
  responseHeaders?: Array<{ header: string; operation: string; value?: string }>;
  requestHeaders?: Array<{ header: string; operation: string; value?: string }>;
}

export interface DNRRule {
  id: number;
  priority: number;
  action: DNRAction;
  condition: DNRCondition;
}

export interface NeedsAgentItem {
  reason: string;
  explanation: string;
  example?: string;
}

export interface ConversionResult {
  rules: DNRRule[];
  needsAgent: NeedsAgentItem[];
}

export interface ListenerMetadata {
  eventName: string;
  urlPatterns: string[];
  resourceTypes?: string[];
  extraInfoSpec?: string[];
  returnBehaviors: string[];
  conditions: Array<{
    kind: string;
    value?: string;
    header?: string;
  }>;
}

export interface MV2Manifest {
  manifest_version: number;
  name: string;
  version: string;
  permissions?: string[];
  host_permissions?: string[];
  background?: {
    scripts?: string[];
    page?: string;
    persistent?: boolean;
    serviceWorker?: string;
  };
  browserAction?: object;
  pageAction?: object;
  content_scripts?: Array<{
    matches: string[];
    js?: string[];
    css?: string[];
  }>;
  contentSecurityPolicy?: string | { extension_pages?: string; sandbox?: string };
  webAccessibleResources?: string[] | Array<{ resources: string[]; matches: string[] }>;
}

export interface MV3Manifest {
  manifest_version: number;
  name: string;
  version: string;
  permissions?: string[];
  host_permissions?: string[];
  background?: { service_worker: string } | { type: string; service_workers?: string[] };
  action?: object;
  content_scripts?: Array<{
    matches: string[];
    js?: string[];
    css?: string[];
  }>;
  content_security_policy?: { extension_pages: string; sandbox?: string };
  declarative_net_request?: { rule_resources: Array<{ id: string; path: string; enabled?: boolean }> };
  web_accessible_resources?: Array<{ resources: string[]; matches: string[] }>;
}

export interface ManifestConversionResult {
  manifest: MV3Manifest;
  needsAgent: NeedsAgentItem[];
}

// Export matcher functions first
export function matchesMatchPattern(url: string, pattern: string): boolean {
  try {
    const regex = patternToRegex(pattern);
    return regex.test(url);
  } catch {
    return false;
  }
}

export function matchesUrlFilter(url: string, filter: string): boolean {
  if (!filter) return false;
  if (filter.startsWith('||')) {
    let host = filter.slice(2);
    // Remove trailing slash if present (||google.com/ -> google.com)
    if (host.endsWith('/')) {
      host = host.slice(0, -1);
    }
    const urlObj = new URL(url);
    return urlObj.hostname === host || urlObj.hostname.endsWith('.' + host);
  }
  if (filter.startsWith('|')) {
    return url.startsWith(filter.slice(1));
  }
  if (filter.endsWith('|')) {
    return url.endsWith(filter.slice(0, -1));
  }
  return url.includes(filter);
}

function patternToRegex(pattern: string): RegExp {
  const parts = pattern.split('://');
  if (parts.length !== 2) {
    throw new Error(`Invalid pattern: ${pattern}`);
  }
  
  const schemePart = parts[0];
  const hostPathPart = parts[1];
  
  let regex = '^';
  
  // Scheme
  if (schemePart === '*') {
    regex += '(https?|ftp|file|ws|wss)';
  } else {
    regex += schemePart.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  
  regex += '://';
  
  // Host and path
  regex += hostPathPart
    .replace(/\./g, '\\.')
    .replace(/\*/g, '.*')
    .replace(/\//g, '\\/');
  
  regex += '$';
  
  return new RegExp(regex);
}

// Convert MV2 match pattern to DNR urlFilter
export function convertMatchPattern(pattern: string): DNRUrlFilterInfo {
  try {
    const parts = pattern.split('://');
    if (parts.length !== 2) {
      return { urlFilter: pattern };
    }
    
    const schemePart = parts[0];
    const hostPathPart = parts[1];
    
    const schemes: string[] = [];
    if (schemePart === '*') {
      schemes.push('http', 'https');
    } else {
      schemes.push(schemePart);
    }
    
    // Parse host/path
    let host = '';
    let path = '';
    
    const slashIdx = hostPathPart.indexOf('/');
    if (slashIdx === -1) {
      host = hostPathPart;
      path = '';
    } else {
      host = hostPathPart.substring(0, slashIdx);
      path = hostPathPart.substring(slashIdx);
    }
    
    // Handle wildcards
    if (host === '*') {
      host = '';
    } else if (host.startsWith('*.') || host === '*') {
      host = host.replace(/^\*\./, '');
    }
    
    // Remove trailing * from path
    if (path === '/*') {
      path = '/';
    } else if (path === '*') {
      path = '';
    } else if (path.endsWith('/*')) {
      path = path.substring(0, path.length - 1);
    }
    
    const urlFilter = '||' + host + path;
    
    return { urlFilter, schemes: schemes.length > 0 ? schemes : undefined };
  } catch {
    return { urlFilter: pattern };
  }
}

// Convert resource types from MV2 to DNR format
function mapResourceType(mv2Type: string): string | null {
  const mapping: Record<string, string> = {
    image: 'image',
    main_frame: 'main_frame',
    sub_frame: 'sub_frame',
    script: 'script',
    stylesheet: 'stylesheet',
    xmlhttprequest: 'xmlhttp_request',
    xmlrequest: 'xmlhttp_request',
    xslt: 'xslt',
    ping: 'ping',
    media: 'media',
    font: 'font',
    document: 'document',
    speculativedocument: 'speculative_document',
    csp_report: 'csp_report',
    prefetch: 'prefetch',
    preflight: 'preflight',
    object: 'object',
    other: 'other'
  };
  
  return mapping[mv2Type.toLowerCase()] ?? null;
}

// Convert listener metadata to DNR rules
export function convertListener(meta: ListenerMetadata): ConversionResult {
  const rules: DNRRule[] = [];
  const needsAgent: NeedsAgentItem[] = [];
  
  // Check for modifyHeaders behavior
  const hasModifyHeaders = meta.returnBehaviors.includes('modifyHeaders');
  
  // If modifyHeaders, check if it's dynamic header rewrite (runtime-computed values)
  if (hasModifyHeaders) {
    // Check for conditions that indicate static, rule-based header modification
    const hasStaticHeaderConditions = meta.conditions.some(c => 
      c.kind === 'headerContains' && (c.header === 'referer' || c.header === 'authorization' || c.header === 'cookie')
    );
    
    // Check if there are any structural conditions at all
    const hasStructuralConditions = meta.conditions.length > 0 && 
      (meta.conditions.some(c => c.kind === 'resourceType' || c.kind === 'urlNotContains' || c.kind === 'headerContains'));
    
    if (!hasStaticHeaderConditions && !hasStructuralConditions) {
      // Runtime header rewrite: no static conditions, modifyHeaders at runtime
      needsAgent.push({
        reason: 'runtime header rewrite -> chrome.declarativeNetRequest.updateDynamicRules with modifyHeaders',
        explanation: 'Rules for modifying request/response headers computed at runtime must be created using chrome.declarativeNetRequest.updateDynamicRules',
        example: `chrome.declarativeNetRequest.updateDynamicRules({
  addRules: [{
    id: 1,
    priority: 1,
    action: { type: 'modifyHeaders', requestHeaders: [...] },
    condition: { resourceTypes: ['xmlhttp_request'], initiatorDomains: ['example.com'] }
  }]
});`
      });
      return { rules: [], needsAgent };
    }
    
    if (hasStaticHeaderConditions) {
      needsAgent.push({
        reason: 'modifyHeaders with dynamic header rewrite',
        explanation: 'Rules for modifying request/response headers must be created at runtime using chrome.declarativeNetRequest.updateDynamicRules',
        example: `chrome.declarativeNetRequest.updateDynamicRules({
  addRules: [{
    id: 1,
    priority: 1,
    action: { type: 'modifyHeaders', requestHeaders: [...] },
    condition: { resourceTypes: ['xmlhttp_request'], initiatorDomains: ['mail.google.com'] }
  }]
});`
      });
      return { rules: [], needsAgent };
    }
  }
  
  // Process each URL pattern
  const priorityOffset = (rulesIndex: number) => 100 - rulesIndex;
  
  for (let i = 0; i < meta.urlPatterns.length; i++) {
    const urlPattern = meta.urlPatterns[i];
    
    // Skip undefined/null urlPatterns - they can't be converted to static rules
    if (urlPattern == null || urlPattern === undefined) {
      needsAgent.push({
        reason: 'runtime URL pattern -> needs dynamic rule creation',
        explanation: 'URL patterns are computed at runtime and cannot be converted to static DNR rules',
        example: `chrome.declarativeNetRequest.updateDynamicRules({
  addRules: [{
    id: 1,
    priority: 1,
    action: { type: 'allow' },
    condition: { urlFilter: computedPattern }
  }]
});`
      });
      continue;
    }
    
    const patternInfo = convertMatchPattern(urlPattern);
    
    const conditions: DNRCondition = {};
    
    // Map resource types from meta.resourceTypes array
    const resourceTypesSet = new Set<string>();
    if (meta.resourceTypes && meta.resourceTypes.length > 0) {
      const mappedTypes = meta.resourceTypes.map(mapResourceType).filter((t): t is string => t !== null);
      mappedTypes.forEach(t => resourceTypesSet.add(t));
    }
    
    // Also process conditions for resourceType (e.g., from 'image' in conditions array)
    for (const cond of meta.conditions) {
      if (cond.kind === 'resourceType' && cond.value) {
        const mapped = mapResourceType(cond.value);
        if (mapped) {
          resourceTypesSet.add(mapped);
        }
      }
    }
    
    // Set the final resourceTypes array
    if (resourceTypesSet.size > 0) {
      conditions.resourceTypes = Array.from(resourceTypesSet);
    }
    
    // Process conditions
    let priority = priorityOffset(i);
    
    for (const cond of meta.conditions) {
      if (cond.kind === 'resourceType' && cond.value) {
        const mapped = mapResourceType(cond.value);
        if (mapped) {
          if (!conditions.resourceTypes) conditions.resourceTypes = [];
          if (!conditions.resourceTypes.includes(mapped)) {
            conditions.resourceTypes.push(mapped);
          }
        }
      } else if (cond.kind === 'urlNotContains' && cond.value) {
        // urlNotContains: emit additional allow rule with higher priority
        const allowRule: DNRRule = {
          id: rules.length + 1,
          priority: priority + 1000,
          action: { type: 'allow' },
          condition: {
            urlFilter: cond.value,
            resourceTypes: conditions.resourceTypes
          }
        };
        rules.push(allowRule);
      } else if (cond.kind === 'headerContains' && cond.header && cond.value) {
        // Extract domain from header value like '//mail.google.com/'
        let domain = '';
        const match = cond.value.match(/\/\/([^\/]+)\//);
        if (match) {
          domain = match[1];
        }
        
        if (domain) {
          if (!conditions.initiatorDomains) conditions.initiatorDomains = [];
          if (!conditions.initiatorDomains.includes(domain)) {
            conditions.initiatorDomains.push(domain);
          }
        }
        // Note: do NOT emit requestHeaders condition when initiatorDomains is set
        // since the referer headerContains has been converted to initiatorDomains
      }
    }
    
    // Add urlFilter condition
    conditions.urlFilter = patternInfo.urlFilter;
    
    // Determine action based on returnBehaviors
    let action: DNRAction;
    
    if (meta.returnBehaviors.includes('cancel')) {
      action = { type: 'block' };
    } else if (meta.returnBehaviors.includes('redirectUrl')) {
      action = { type: 'redirect', redirectUrl: '' }; // Will need runtime for actual redirect
    } else {
      action = { type: 'allow' };
    }
    
    const rule: DNRRule = {
      id: rules.length + 1,
      priority,
      action,
      condition: conditions
    };
    
    rules.push(rule);
  }
  
  return { rules, needsAgent };
}

// Convert MV2 manifest to MV3
export function convertManifest(mv2Manifest: MV2Manifest, rulesFile: string = 'dnr_rules.json'): ManifestConversionResult {
  const needsAgent: NeedsAgentItem[] = [];
  
  const mv3Manifest: MV3Manifest = {
    manifest_version: 3,
    name: mv2Manifest.name,
    version: mv2Manifest.version
  };
  
  // Process permissions
  const permissions = [...(mv2Manifest.permissions || [])];
  const hostPermissions: string[] = [];
  
  // Extract host permissions from content_scripts matches
  if (mv2Manifest.content_scripts && mv2Manifest.content_scripts.length > 0) {
    for (const script of mv2Manifest.content_scripts) {
      for (const match of script.matches) {
        if (!hostPermissions.includes(match)) {
          hostPermissions.push(match);
        }
      }
    }
  }
  
  // Handle webRequestBlocking - remove and add declarativeNetRequest
  const hasWebRequestBlocking = permissions.some(p => 
    p === 'webRequest' || p === 'webRequestBlocking' || p === '*://*/*'
  );
  
  if (hasWebRequestBlocking) {
    const newPermissions: string[] = [];
    const hostPatterns: string[] = [];
    
    for (const p of permissions) {
      if (p === 'webRequest' || p === 'webRequestBlocking') {
        // Skip - will add declarativeNetRequestWithHostAccess
        continue;
      }
      // Capture host patterns from permissions to move to host_permissions
      if (p.includes('://')) {
        hostPatterns.push(p);
      } else {
        newPermissions.push(p);
      }
    }
    
    mv3Manifest.permissions = newPermissions;
    mv3Manifest.host_permissions = [...hostPatterns, ...hostPermissions];
    
    // Add declarativeNetRequestWithHostAccess
    mv3Manifest.permissions!.push('declarativeNetRequestWithHostAccess');
    mv3Manifest.declarative_net_request = {
      rule_resources: [
        { id: 'ruleset_1', path: rulesFile, enabled: true }
      ]
    };
  } else {
    mv3Manifest.permissions = permissions;
    if (hostPermissions.length > 0) {
      mv3Manifest.host_permissions = hostPermissions;
    }
  }
  
  // Process background
  if (mv2Manifest.background) {
    const bg = mv2Manifest.background;
    
    if (bg.serviceWorker) {
      // Already MV3
      mv3Manifest.background = { service_worker: bg.serviceWorker };
    } else if (bg.scripts && bg.scripts.length > 0) {
      if (bg.scripts.length === 1) {
        mv3Manifest.background = { service_worker: bg.scripts[0] };
      } else {
        // Multiple scripts need special handling
        mv3Manifest.background = { type: 'module', service_workers: bg.scripts };
        needsAgent.push({
          reason: 'multiple background scripts',
          explanation: 'MV3 requires a single service worker. Bundle scripts or use dynamic imports.',
          example: 'Create a single background.js that imports all necessary modules'
        });
      }
    }
  }
  
  // Process browserAction/pageAction -> action
  if (mv2Manifest.browserAction) {
    mv3Manifest.action = mv2Manifest.browserAction;
  } else if (mv2Manifest.pageAction) {
    mv3Manifest.action = mv2Manifest.pageAction;
  }
  
  // Process content_scripts
  if (mv2Manifest.content_scripts) {
    mv3Manifest.content_scripts = mv2Manifest.content_scripts;
  }
  
  // Process CSP
  if (mv2Manifest.contentSecurityPolicy) {
    let hasUnsafeEval = false;
    let cspString = '';
    
    if (typeof mv2Manifest.contentSecurityPolicy === 'string') {
      cspString = mv2Manifest.contentSecurityPolicy;
      hasUnsafeEval = cspString.includes('unsafe-eval');
    } else {
      cspString = mv2Manifest.contentSecurityPolicy.extension_pages || '';
      hasUnsafeEval = cspString.includes('unsafe-eval');
    }
    
    if (hasUnsafeEval) {
      needsAgent.push({
        reason: 'unsafe-eval in CSP',
        explanation: 'MV3 does not allow unsafe-eval. Refactor code to avoid eval() or use unsafe-inline with nonce.',
        example: 'Remove unsafe-eval from CSP and use function references instead of eval()'
      });
    }
    
    const sandbox = typeof mv2Manifest.contentSecurityPolicy === 'object' ? mv2Manifest.contentSecurityPolicy.sandbox : undefined;
    
    mv3Manifest.content_security_policy = {
      extension_pages: cspString.replace(/'unsafe-eval'/g, '').replace(/'unsafe-inline'/g, ''),
      sandbox
    };
  }
  
  // Process web_accessible_resources
  // Handle both camelCase (webAccessibleResources) and snake_case (web_accessible_resources)
  const wares = mv2Manifest.webAccessibleResources || (mv2Manifest as any).web_accessible_resources;
  if (wares) {
    const resources = wares;
    if (Array.isArray(resources) && resources.length > 0) {
      if (typeof resources[0] === 'string') {
        // MV2 array form - convert to object array
        // Use content script matches if available, otherwise <all_urls>
        const matches = mv2Manifest.content_scripts && mv2Manifest.content_scripts.length > 0
          ? mv2Manifest.content_scripts.flatMap(cs => cs.matches)
          : ['<all_urls>'];
        mv3Manifest.web_accessible_resources = [
          { resources: resources as string[], matches }
        ];
      } else {
        // Already object form, keep as is
        mv3Manifest.web_accessible_resources = resources as Array<{ resources: string[]; matches: string[] }>;
      }
    }
  }
  
  return { manifest: mv3Manifest, needsAgent };
}
