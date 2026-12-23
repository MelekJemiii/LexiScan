import { describe, expect, it } from 'vitest';
import { analyze, checkProtections, findClauses, findFacts, scoreOf } from '../lib/analyzer';
import { SAMPLE_CONTRACT } from '../lib/sample';

const ids = (text: string) => findClauses(text).map((f) => f.id);

describe('findClauses', () => {
  it('gives the same answer every time', () => {
    // Regression: global regexes made every second analysis miss clauses.
    const first = findClauses(SAMPLE_CONTRACT);
    for (let i = 0; i < 4; i++) expect(findClauses(SAMPLE_CONTRACT)).toEqual(first);
  });

  it('points at the exact words of the contract', () => {
    for (const f of findClauses(SAMPLE_CONTRACT)) expect(SAMPLE_CONTRACT.slice(f.start, f.end).replace(/\s+/g, ' ')).toBe(f.excerpt);
    expect(findClauses(SAMPLE_CONTRACT).find((f) => f.id === 'indemnity')?.excerpt).toBe('The Contractor shall indemnify the Client against all claims arising from the services, without limit.');
  });

  it.each([
    ['Le contrat est renouvelé par tacite reconduction.', 'renewal'],
    ['Le prestataire accepte une clause de non-concurrence.', 'noncompete'],
    ['Des pénalités de 500 euros par jour sont dues.', 'penalty'],
    ['Le client peut modifier le contrat de façon unilatérale.', 'unilateral'],
    ['Le présent contrat est régi par le droit français.', 'law'],
  ])('reads French: %s', (text, id) => expect(ids(text)).toContain(id));

  it('is calmer when a clause works both ways', () => {
    expect(findClauses('Each party shall indemnify the other for damage it causes.')[0]).toMatchObject({ id: 'indemnity', severity: 'low' });
  });

  it('finds nothing in harmless text', () => expect(ids('Thank you for lunch. See you on Monday.')).toEqual([]));
});

it('lists the protections that are missing', () => {
  const missing = checkProtections(SAMPLE_CONTRACT).filter((p) => !p.present).map((p) => p.id);
  expect(missing).toEqual(['late', 'cap', 'data']);
  expect(checkProtections('La responsabilité du prestataire est limitée à 5 000 €.').find((p) => p.id === 'cap')?.present).toBe(true);
});

it('reads parties, amounts, dates and periods', () => {
  expect(findFacts(SAMPLE_CONTRACT)).toEqual({ parties: ['Northwind Example Ltd', 'Alex Sample'], amounts: ['4,000 EUR per month'], dates: ['5 January 2027'], periods: ['60 days', 'twelve months', 'one year', '24 months', '90 days notice'] });
  expect(findFacts('Entre la société Exemple et Mme Dupont. Le prix est de 1 500 € et le contrat commence le 3 février 2027 pour six mois.')).toMatchObject({ amounts: ['1 500 €'], dates: ['3 février 2027'] });
});

it('scores by how serious the clauses are', () => {
  expect(analyze(SAMPLE_CONTRACT).score).toBe('High');
  expect(scoreOf([])).toBe('Low');
});
