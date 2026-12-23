import { describe, expect, it } from 'vitest';
import { analyze, findClauses } from '../lib/analyzer';
import { addMonths, suggestDates, toIcs } from '../lib/dates';
import { fairClause, isFrench } from '../lib/fair';
import { extractText } from '../lib/ocr';
import { brokenRules, HOUSE_RULES } from '../lib/rules';
import { SAMPLE_CONTRACT } from '../lib/sample';
import { fillTemplate, TEMPLATES } from '../lib/templates';
import { compareVersions } from '../lib/versions';
import { toWord } from '../lib/word';

describe('dates', () => {
  it('works out when the sample ends and the last day to stop it', () => {
    expect(suggestDates(SAMPLE_CONTRACT).map((d) => [d.label, d.date])).toEqual([
      ['Contract starts', '2027-01-05'],
      ['Last day to stop it', '2027-10-07'],
      ['Contract ends', '2028-01-05'],
    ]);
  });
  it('reads French dates and ignores impossible ones', () => {
    expect(suggestDates('Le contrat prend effet le 1er mars 2027. La période d’essai se termine le 31/05/2027. Fait le 31 février 2027.').map((d) => [d.label, d.date])).toEqual([['Contract starts', '2027-03-01'], ['Trial period ends', '2027-05-31']]);
  });
  it('keeps the end of the month', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2027-03-15', -3)).toBe('2026-12-15');
  });
  it('makes a calendar file with alarms', () => {
    const ics = toIcs([{ id: 'x', key: 'x', label: 'Ends', date: '2027-01-31', contract: 'Lease, office' }], new Date('2026-12-23T08:00:00Z'));
    expect(ics).toContain('DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201');
    expect(ics).toContain('SUMMARY:Ends: Lease\\, office');
    expect(ics.split('BEGIN:VALARM')).toHaveLength(3);
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75 || /[^\x00-\x7f]/.test(l))).toBe(true);
  });
});

describe('fair wording', () => {
  it('keeps the number and title of the clause', () => {
    const clause = findClauses(SAMPLE_CONTRACT).find((f) => f.id === 'indemnity')!;
    expect(fairClause({ ...clause, excerpt: `4. Indemnity. ${clause.excerpt}` }, false)).toMatch(/^4\. Indemnity\. Each party covers/);
    expect(fairClause(clause, false)).toMatch(/^Each party covers/);
  });
  it('is no longer a high risk itself', () => {
    for (const f of findClauses(SAMPLE_CONTRACT)) {
      const fair = fairClause(f, false);
      if (fair) expect(findClauses(fair).filter((x) => x.severity === 'high'), fair).toEqual([]);
    }
  });
  it('knows French from English', () => {
    expect(isFrench('Le contrat est conclu entre les parties pour une durée de six mois.')).toBe(true);
    expect(isFrench(SAMPLE_CONTRACT)).toBe(false);
  });
});

describe('house rules', () => {
  const broken = (text: string) => brokenRules(HOUSE_RULES.map((r) => r.id), analyze(text), text).map((r) => r.id);
  it('finds the rules that the sample breaks', () => expect(broken(SAMPLE_CONTRACT)).toEqual(['pay30', 'cap', 'ownpaid', 'nocompete', 'nochange', 'norenew', 'late']));
  it.each([['Invoices are payable within 30 days.', false], ['Invoices are payable within sixty days.', true], ['Le paiement est dû sous 45 jours.', true]])('%s', (text, late) => expect(broken(text).includes('pay30')).toBe(late));
});

describe('versions', () => {
  it('says what moved, and flags a new risk', () => {
    const next = SAMPLE_CONTRACT.replace('within 60 days', 'within 45 days').replace('10. Governing law.', '10. Penalties. The Contractor pays a penalty of 500 EUR for each late day.\n\n11. Governing law.');
    const changes = compareVersions(SAMPLE_CONTRACT, next);
    expect(changes.find((c) => c.after.includes('45 days'))?.kind).toBe('changed');
    expect(changes.find((c) => c.after.includes('penalty'))).toMatchObject({ kind: 'added', risk: 'Fixed penalties' });
  });
  it('sees nothing when only the line breaks move', () => expect(compareVersions('One party pays the other party.\nIt pays on time every month.', 'One party pays the other\nparty. It pays on time every month.')).toEqual([]));
});

describe('templates', () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s has no high risk and every field is used', (_, t) => {
    const text = fillTemplate(t, Object.fromEntries(t.fields.map((f) => [f.id, f.example])));
    expect(text).not.toMatch(/[[{]/);
    expect(findClauses(text).filter((f) => f.severity === 'high')).toEqual([]);
    for (const f of t.fields) expect(t.body).toContain(`{${f.id}}`);
  });
  it('shows the gaps', () => expect(fillTemplate(TEMPLATES[0], { you: 'Ada' })).toContain('[The client] (the "Client") and Ada'));
});

it('writes a Word file with tracked changes, and reads it back', async () => {
  const clause = findClauses(SAMPLE_CONTRACT).find((f) => f.id === 'indemnity')!;
  const blob = await toWord('Agreement', SAMPLE_CONTRACT, [{ start: clause.start, end: clause.end, replacement: 'Each party pays for the damage it causes.' }]);
  const text = await extractText(Buffer.from(await blob.arrayBuffer()), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  // mammoth shows the document with the changes accepted.
  expect(text).toContain('4. Indemnity. Each party pays for the damage it causes.');
  expect(text).not.toContain('without limit');
  expect(text).toContain('6. Non-compete.');
});
