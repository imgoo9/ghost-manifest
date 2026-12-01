import { FixtureScenario } from './fixture-server.js';

export interface ProbeResult {
  name: string;
  url: string;
  expected: 'loaded' | 'blocked';
  mv2: 'loaded' | 'blocked';
  mv3: 'loaded' | 'blocked';
  match: boolean;
  asExpected: boolean;
}

export interface SeanceReport {
  scenario: string;
  probes: ProbeResult[];
  verdict: 'MATCH' | 'MISMATCH';
  shims: string[];
  oracle?: 'live' | 'recorded';
}

export function compare(
  scenarioName: string,
  scenario: FixtureScenario,
  mv2Hits: string[],
  mv3Hits: string[],
  shims: string[] = [],
  oracle: 'live' | 'recorded' = 'live'
): SeanceReport {
  // Parse hit format: host+url (e.g., "lh3.googleusercontent.com/proxy/track1.gif")
  // and compare against probe URLs (e.g., "https://lh3.googleusercontent.com/proxy/track1.gif")
  const mv2HitPaths = new Set(mv2Hits.map((h) => extractPathFromHit(h, scenario.hosts)));
  const mv3HitPaths = new Set(mv3Hits.map((h) => extractPathFromHit(h, scenario.hosts)));

  const probes: ProbeResult[] = scenario.probes.map((probe) => {
    // Extract path from probe URL (e.g., "/proxy/track1.gif")
    const probePath = extractPath(probe.url);
    const mv2 = mv2HitPaths.has(probePath) ? 'loaded' : 'blocked';
    const mv3 = mv3HitPaths.has(probePath) ? 'loaded' : 'blocked';
    const expected = probe.expected ?? (probe.name === 'tracker pixel' ? 'blocked' : 'loaded');
    const match = mv2 === mv3;
    const asExpected = mv3 === expected;

    return {
      name: probe.name,
      url: probe.url,
      expected,
      mv2,
      mv3,
      match,
      asExpected,
    };
  });

  const allMatch = probes.every((p) => p.match);
  const allAsExpected = probes.every((p) => p.asExpected);
  const verdict = allMatch && allAsExpected ? 'MATCH' : 'MISMATCH';

  return {
    scenario: scenarioName,
    probes,
    verdict,
    shims,
    oracle,
  };
}

// Extract path from hit string like "lh3.googleusercontent.com/proxy/track1.gif ref=..." or without ref
function extractPathFromHit(hit: string, hosts: string[]): string {
  // Strip the " ref=..." suffix if present
  const cleanHit = hit.replace(/ ref=.*$/, '');

  // The hit contains host+path, we need just the path
  // Find which host this belongs to and strip it
  for (const host of hosts) {
    if (cleanHit.startsWith(host)) {
      return cleanHit.substring(host.length);
    }
  }

  // If no host matches, assume it's already just a path
  return cleanHit;
}

function extractPath(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url;
  }
}
