import { describe, expect, it } from 'vitest';
import { analyzeContract, calculateScore, detectRisks } from '../lib/analyzer';

const CONTRACT = `The Contractor shall indemnify the Client against all claims. This agreement will automatically renew each year. The Client may unilaterally change the fees.`;

describe('detectRisks', () => {
  it('gives the same answer every time', () => {
    // Regression: global regexes made every second analysis miss clauses.
    const first = detectRisks(CONTRACT);
    for (let i = 0; i < 5; i++) expect(detectRisks(CONTRACT)).toEqual(first);
    expect(first.risks).toHaveLength(3);
  });

  it('quotes the sentence behind each risk', () => {
    const { evidence } = detectRisks(CONTRACT);
    expect(evidence.map((e) => e.excerpt)).toEqual([
      'The Contractor shall indemnify the Client against all claims.',
      'This agreement will automatically renew each year.',
      'The Client may unilaterally change the fees.',
    ]);
  });

  it('goes past a clause title to the clause itself', () => {
    const text = '7. Termination. The Client may end this agreement at any time. Other text follows here.';
    expect(detectRisks(text).evidence[0].excerpt).toBe('Termination. The Client may end this agreement at any time.');
  });

  it.each(['Automatic renewal applies', 'will be automatically renewed', 'an auto-renewal term'])('spots auto-renewal in "%s"', (text) => {
    expect(detectRisks(text).risks[0]).toMatch(/^Auto-renewal/);
  });

  it('finds nothing in harmless text', () => {
    expect(detectRisks('Thank you for lunch. See you on Monday.')).toEqual({ risks: [], evidence: [], totalWeight: 0 });
  });
});

describe('calculateScore', () => {
  it.each([
    [0, 0, 'Low'],
    [5, 2, 'Medium'],
    [3, 3, 'Medium'],
    [10, 4, 'High'],
    [6, 6, 'High'],
  ])('weight %i with %i risks is %s', (weight, count, score) => {
    expect(calculateScore(weight, count)).toBe(score);
  });
});

describe('analyzeContract', () => {
  it('works without a Hugging Face key', async () => {
    delete process.env.HUGGINGFACE_API_KEY;
    const result = await analyzeContract(CONTRACT);
    expect(result.score).toBe('Medium');
    expect(result.summary).toMatch(/legal agreement/);
  });

  it('refuses to score text that is too short', async () => {
    expect((await analyzeContract('hello')).summary).toMatch(/too short/);
  });
});
