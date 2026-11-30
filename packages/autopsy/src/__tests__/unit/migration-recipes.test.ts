import { describe, test, expect } from 'vitest';
import { loadMigrationRules, getFixRecipe } from '../../rules/migration-recipes';

describe('migration-recipes', () => {
  test('should load default recipes', () => {
    const rules = loadMigrationRules('/nonexistent');
    
    expect(rules.size).toBeGreaterThan(0);
    expect(rules.has('MANIFEST_VERSION')).toBe(true);
    expect(rules.has('WEB_REQUEST_BLOCKING')).toBe(true);
  });

  test('should get fix recipe for rule ID', () => {
    const rules = loadMigrationRules('/nonexistent');
    const recipe = getFixRecipe(rules, 'MANIFEST_VERSION');
    
    expect(recipe).toContain('MANIFEST_VERSION');
    expect(recipe).toContain('"manifest_version": 2');
    expect(recipe).toContain('"manifest_version": 3');
  });

  test('should handle unknown rule ID', () => {
    const rules = loadMigrationRules('/nonexistent');
    const recipe = getFixRecipe(rules, 'UNKNOWN_RULE');
    
    expect(recipe).toContain('No recipe available');
  });

  test('should include source URL in recipe', () => {
    const rules = loadMigrationRules('/nonexistent');
    const recipe = getFixRecipe(rules, 'WEB_REQUEST_BLOCKING');
    
    expect(recipe).toContain('https://');
  });
});