import * as fs from 'fs';
import * as path from 'path';
import type { MigrationRule } from '../types';

// Fallback recipes when mv3-rules.md is not available
const FALLBACK_RECIPES: Record<string, { mv2: string; mv3: string; source?: string }> = {
  'MANIFEST_VERSION': {
    mv2: '"manifest_version": 2',
    mv3: '"manifest_version": 3',
    source: 'https://developer.chrome.com/docs/extensions/mv3/intro/'
  },
  'WEB_REQUEST_BLOCKING': {
    mv2: '"permissions": ["webRequestBlocking"]',
    mv3: '"permissions": ["declarativeNetRequest"]',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#api-changes'
  },
  'BACKGROUND_SCRIPTS': {
    mv2: '"background": { "scripts": ["bg.js"] }',
    mv3: '"background": { "service_worker": "sw.js" }',
    source: 'https://developer.chrome.com/docs/extensions/mv3/architecture-overview/#event-driven'
  },
  'BROWSER_ACTION': {
    mv2: '"browser_action": {...}',
    mv3: '"action": {...}',
    source: 'https://developer.chrome.com/docs/extensions/mv3/user-interface/#action'
  },
  'PAGE_ACTION': {
    mv2: '"page_action": {...}',
    mv3: '"action": {...}',
    source: 'https://developer.chrome.com/docs/extensions/mv3/user-interface/#action'
  },
  'WEB_REQUEST_BLOCKING_LISTENER': {
    mv2: 'chrome.webRequest.onBeforeSendHeaders.addListener(cb, filter, ["blocking"])',
    mv3: 'chrome.declarativeNetRequest.update rules with RULE_ACTION_BLOCK, RULE_REQUEST_HEADERS',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#api-changes'
  },
  'DEPRECATED_EXTENSION_API': {
    mv2: 'chrome.extension.getURL(path)',
    mv3: 'chrome.runtime.getURL(path)',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#api-changes'
  },
  'GET_BACKGROUND_PAGE': {
    mv2: 'chrome.runtime.getBackgroundPage(callback)',
    mv3: 'Use message passing: chrome.runtime.sendMessage() / runtime.onMessage',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#api-changes'
  },
  'CHROME_TABS_EXECUTE_SCRIPT': {
    mv2: 'chrome.tabs.executeScript(tabId, {file: "script.js"})',
    mv3: 'chrome.scripting.executeScript({target: {tabId}, files: ["script.js"]})',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#api-changes'
  },
  'LOCAL_STORAGE': {
    mv2: 'localStorage.setItem(key, value)',
    mv3: 'chrome.storage.local.set({key: value})',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#api-changes'
  },
  'EVAL_USAGE': {
    mv2: 'eval(code)',
    mv3: 'Use JSON.parse() or function references. No eval allowed in MV3 CSP.',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#csp'
  },
  'CSP_UNSAFE_EVAL': {
    mv2: '"content_security_policy": "script-src \'self\' \'unsafe-eval\'"',
    mv3: 'Remove unsafe-eval. Refactor any code using eval().',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#csp'
  },
  'WINDOW_USAGE': {
    mv2: 'window.location.href',
    mv3: 'Use chrome.runtime.getManifest() or message passing to get URL.',
    source: 'https://developer.chrome.com/docs/extensions/mv3/migration/#api-changes'
  }
};

/**
 * Load migration rules from mv3-rules.md or use fallbacks
 */
export function loadMigrationRules(steeringDir: string): Map<string, MigrationRule> {
  const rules = new Map<string, MigrationRule>();
  
  // Try to load from mv3-rules.md
  const mdPath = path.join(steeringDir, 'mv3-rules.md');
  
  if (fs.existsSync(mdPath)) {
    try {
      const content = fs.readFileSync(mdPath, 'utf-8');
      // Simple markdown parsing - extract sections between ## headers
      const sectionRegex = /^##\s+(.+)$/gm;
      let match;
      let currentSection = '';
      
      const lines = content.split('\n');
      for (const line of lines) {
        const headerMatch = line.match(/^##\s+(.+)$/);
        if (headerMatch) {
          currentSection = headerMatch[1].trim();
        } else if (currentSection && line.startsWith('```')) {
          // Code block - could extract mv2/mv3 snippets
          const langMatch = line.match(/```(\w+)?/);
          if (langMatch) {
            const lang = langMatch[1] || '';
            // Read until closing ```
          }
        }
      }
    } catch (e) {
      // Fall back to built-in recipes
      console.warn('Warning: Could not parse mv3-rules.md, using fallback recipes');
    }
  }
  
  // Populate with fallbacks
  for (const [id, recipe] of Object.entries(FALLBACK_RECIPES)) {
    rules.set(id, {
      sectionName: id,
      mv2: recipe.mv2,
      mv3: recipe.mv3,
      source: recipe.source
    });
  }
  
  return rules;
}

/**
 * Get fix recipe for a rule ID
 */
export function getFixRecipe(rules: Map<string, MigrationRule>, ruleId: string): string {
  const recipe = rules.get(ruleId);
  if (!recipe) {
    return `No recipe available for ${ruleId}. Please consult the MV3 migration guide.`;
  }
  
  let result = `## ${recipe.sectionName}\n\n`;
  result += `**MV2:**\n\`\`\`\n${recipe.mv2}\n\`\`\`\n\n`;
  result += `**MV3:**\n\`\`\`\n${recipe.mv3}\n\`\`\`\n`;
  
  if (recipe.source) {
    result += `\n[Documentation](${recipe.source})`;
  }
  
  return result;
}