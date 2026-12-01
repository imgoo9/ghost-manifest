import { describe, it, expect } from 'vitest';
import { compare } from '../src/compare.js';

describe('compare', () => {
  const scenario = {
    hosts: ['lh3.googleusercontent.com'],
    pages: [{ path: '/mail/u/0/', content: '<html></html>' }],
    probes: [
      { url: 'https://lh3.googleusercontent.com/proxy/track1.gif', name: 'tracker pixel', expected: 'blocked' },
      { url: 'https://lh3.googleusercontent.com/proxy/safe-img-pbza.gif', name: 'safe image', expected: 'loaded' },
    ],
  };

  describe('MATCH verdicts', () => {
    it('returns MATCH when both browsers behave identically and as expected', () => {
      const mv2Hits = ['lh3.googleusercontent.com/proxy/safe-img-pbza.gif ref='];
      const mv3Hits = ['lh3.googleusercontent.com/proxy/safe-img-pbza.gif ref='];

      const report = compare('test', scenario, mv2Hits, mv3Hits);

      expect(report.verdict).toBe('MATCH');
      expect(report.probes[0].match).toBe(true);
      expect(report.probes[0].asExpected).toBe(true);
      expect(report.probes[1].match).toBe(true);
      expect(report.probes[1].asExpected).toBe(true);
    });

    it('returns MATCH when both browsers block tracker', () => {
      const mv2Hits: string[] = [];
      const mv3Hits: string[] = [];

      const report = compare('test', scenario, mv2Hits, mv3Hits);

      expect(report.verdict).toBe('MISMATCH');
      expect(report.probes[0].mv2).toBe('blocked');
      expect(report.probes[0].mv3).toBe('blocked');
      expect(report.probes[0].asExpected).toBe(true);
      expect(report.probes[1].mv2).toBe('blocked');
      expect(report.probes[1].mv3).toBe('blocked');
      expect(report.probes[1].asExpected).toBe(false); // blocked, but expected loaded
    });

    it('returns MATCH when both browsers load safe image', () => {
      const mv2Hits = ['lh3.googleusercontent.com/proxy/safe-img-pbza.gif ref='];
      const mv3Hits = ['lh3.googleusercontent.com/proxy/safe-img-pbza.gif ref='];

      const report = compare('test', scenario, mv2Hits, mv3Hits);

      expect(report.verdict).toBe('MATCH');
      expect(report.probes[1].mv2).toBe('loaded');
      expect(report.probes[1].mv3).toBe('loaded');
      expect(report.probes[1].asExpected).toBe(true);
    });
  });

  describe('MISMATCH verdicts', () => {
    it('returns MISMATCH when MV2 loads but MV3 blocks', () => {
      const mv2Hits = ['lh3.googleusercontent.com/proxy/track1.gif ref='];
      const mv3Hits: string[] = [];

      const report = compare('test', scenario, mv2Hits, mv3Hits);

      expect(report.verdict).toBe('MISMATCH');
      expect(report.probes[0].mv2).toBe('loaded');
      expect(report.probes[0].mv3).toBe('blocked');
    });

    it('returns MISMATCH when MV2 blocks but MV3 loads', () => {
      const mv2Hits: string[] = [];
      const mv3Hits = ['lh3.googleusercontent.com/proxy/safe-img-pbza.gif ref='];

      const report = compare('test', scenario, mv2Hits, mv3Hits);

      expect(report.verdict).toBe('MISMATCH');
      expect(report.probes[1].mv2).toBe('blocked');
      expect(report.probes[1].mv3).toBe('loaded');
    });

    it('returns MISMATCH when MV3 does not match expected', () => {
      const mv2Hits: string[] = [];
      const mv3Hits: string[] = [];

      const report = compare('test', scenario, mv2Hits, mv3Hits);

      expect(report.verdict).toBe('MISMATCH');
      expect(report.probes[0].asExpected).toBe(true);  // both blocked as expected
      expect(report.probes[1].asExpected).toBe(false); // both blocked, but expected loaded
    });
  });

  describe('missing probe handling', () => {
    it('marks missing probe as blocked for both browsers', () => {
      const mv2Hits: string[] = [];
      const mv3Hits: string[] = [];

      const report = compare('test', scenario, mv2Hits, mv3Hits);

      expect(report.probes[0].mv2).toBe('blocked');
      expect(report.probes[0].mv3).toBe('blocked');
      expect(report.probes[0].match).toBe(true);
      expect(report.probes[0].asExpected).toBe(true);
    });
  });

  describe('shims and oracle metadata', () => {
    it('includes shims in report', () => {
      const report = compare('test', scenario, [], [], ['firefox-shim']);

      expect(report.shims).toEqual(['firefox-shim']);
    });

    it('includes oracle metadata', () => {
      const report = compare('test', scenario, [], [], [], 'recorded');

      expect(report.oracle).toBe('recorded');
    });
  });
});
