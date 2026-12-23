import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerQuestion, rewriteClauses, writeEmail } from '../lib/assistant';
import { findClauses } from '../lib/analyzer';
import { diffWords } from '../lib/diff';
import { SAMPLE_CONTRACT } from '../lib/sample';
import { realQuotes, search } from '../lib/search';

const reply = (content: unknown) => vi.stubGlobal('fetch', vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] })));
const withAi = () => vi.stubEnv('AI_API_KEY', 'test');
afterEach(() => (vi.unstubAllGlobals(), vi.unstubAllEnvs()));

describe('search', () => {
  it.each([
    ['When do I get paid?', 'payable within 60 days'],
    ['How can I end this contract?', '90 days notice'],
    ['Who owns the work?', 'belongs to the Client'],
  ])('%s', (question, words) => expect(search(SAMPLE_CONTRACT, question).map((p) => p.text).join(' ')).toContain(words));
});

describe('answers', () => {
  it('falls back to passages without AI', async () => {
    expect(await answerQuestion(SAMPLE_CONTRACT, 'When do I get paid?')).toMatchObject({ source: 'search' });
  });
  it('keeps real quotes only', async () => {
    withAi();
    reply({ found: true, answer: '60 days.', quotes: ['Invoices are payable within 60 days of receipt.', 'The Client pays a bonus of 9,000 EUR.'] });
    expect(await answerQuestion(SAMPLE_CONTRACT, 'When do I get paid?')).toEqual({ answer: '60 days.', quotes: ['Invoices are payable within 60 days of receipt.'], source: 'ai' });
  });
  it('does not trust an answer whose quotes are all invented', async () => {
    withAi();
    reply({ found: true, answer: 'In 5 days.', quotes: ['Invoices are payable within 5 days.'] });
    expect((await answerQuestion(SAMPLE_CONTRACT, 'When do I get paid?')).source).toBe('search');
  });
  it('falls back when the service is down or answers nonsense', async () => {
    withAi();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => new Response('busy', { status: 429 })));
    expect((await answerQuestion(SAMPLE_CONTRACT, 'When do I get paid?')).source).toBe('search');
    reply({ wrong: 'shape' });
    expect((await writeEmail(findClauses(SAMPLE_CONTRACT), [])).source).toBe('template');
  });
});

describe('rewriteClauses', () => {
  const findings = findClauses(SAMPLE_CONTRACT).filter((f) => ['indemnity', 'unilateral'].includes(f.id));
  it('skips a clause that the model did not change', async () => {
    withAi();
    reply({ indemnity: { explanation: 'x', rewrite: 'Liability is capped at the fees.' }, unilateral: { explanation: 'x', rewrite: findings.find((f) => f.id === 'unilateral')!.excerpt } });
    expect((await rewriteClauses(findings))?.map((r) => r.id)).toEqual(['indemnity']);
  });
  it('fails when a clause is missing from the answer', async () => {
    withAi();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    reply({ indemnity: { explanation: 'x', rewrite: 'Liability is capped at the fees.' } });
    expect(await rewriteClauses(findings)).toBeNull();
  });
});

it('matches quotes despite line breaks and curly quotes', () => {
  expect(realQuotes(['the Client\u2019s work  product'], 'All of the Client\'s\nwork product.')).toHaveLength(1);
});

it('marks what changed between two clauses', () => {
  expect(diffWords('pay without limit now', 'pay up to 100 now')).toEqual([
    { kind: 'same', text: 'pay' },
    { kind: 'removed', text: 'without limit' },
    { kind: 'added', text: 'up to 100' },
    { kind: 'same', text: 'now' },
  ]);
});
