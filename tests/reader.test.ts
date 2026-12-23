import { describe, expect, it } from 'vitest';
import { findClauses } from '../lib/analyzer';
import { readClauses, sentences } from '../lib/clause-model';
import { bySide, findDuties } from '../lib/duties';

const CONTRACT = `SERVICES AGREEMENT between Northwind Example Ltd and Alex Sample.
1. The Contractor shall deliver the website within 30 days of signature.
2. The Client shall pay each invoice within 45 days.
3. During the term and for one year after, the Contractor shall not solicit or hire any employee of the Client.
4. The Client may, upon reasonable notice, inspect and audit the books and records of the Contractor relating to this Agreement.
5. The Contractor shall maintain commercial general liability insurance of at least one million dollars per occurrence.
6. This Agreement shall be governed by the laws of the State of New York.
7. Each party shall keep the information of the other secret.`;

describe('trained clause reader', () => {
  it('finds kinds that no keyword list had', () => {
    const found = findClauses(CONTRACT);
    const text = (id: string) => found.find((f) => f.id === id)?.excerpt;
    expect(text('nosolicit')).toContain('solicit or hire');
    expect(text('audit')).toContain('inspect and audit');
    expect(text('insurance')).toContain('general liability insurance');
    expect(text('law')).toContain('State of New York');
  });
  it('stays silent on ordinary text', () => expect(readClauses('We had lunch by the river. The weather was good, and everybody went home early that day.')).toEqual({}));
  it('keeps the place of every sentence', () => {
    for (const [a, b] of sentences(CONTRACT)) expect(CONTRACT.slice(a, b).trim().length).toBeGreaterThan(20);
  });
});

describe('duties', () => {
  it('says who has to do what, and by when', () => {
    const sides = Object.fromEntries(bySide(findDuties(CONTRACT)));
    expect(sides.Client[0]).toMatchObject({ text: 'shall pay each invoice within 45 days.', deadline: 'within 45 days' });
    expect(sides.Contractor).toHaveLength(3);
    expect(sides['Both sides']).toHaveLength(1);
    expect(Object.keys(sides)).not.toContain('Agreement');
  });
  it('reads French', () => expect(findDuties('Le Prestataire s’engage à livrer le site sous 30 jours. Le Client doit régler chaque facture.').map((d) => d.who)).toEqual(['Prestataire', 'Client']));
});
