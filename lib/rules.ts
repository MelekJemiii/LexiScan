import type { Analysis } from './analyzer';

export interface HouseRule {
  id: string;
  title: string;
  hint: string;
  /** What breaks the rule in this contract, or null when it is respected. */
  check: (analysis: Analysis, text: string) => string | null;
}

const clause = (id: string) => (a: Analysis) => a.findings.find((f) => f.id === id && f.severity !== 'low')?.excerpt ?? null;
const protection = (id: string, missing: string) => (a: Analysis) => (a.protections.find((p) => p.id === id)?.present ? null : missing);

const PAYMENT = /[^.;\n]*(?:payable|paid|payment|invoice|paiement|règlement|facture)[^.;\n]*?(\d{1,3}|thirty|forty-five|sixty|ninety|trente|soixante|quatre-vingt-dix)\s(?:calendar\s)?(?:days|jours)[^.;\n]*/i;
const WORDS: Record<string, number> = { thirty: 30, trente: 30, 'forty-five': 45, sixty: 60, soixante: 60, ninety: 90, 'quatre-vingt-dix': 90 };

export const HOUSE_RULES: HouseRule[] = [
  {
    id: 'pay30',
    title: 'I am paid within 30 days',
    hint: 'Longer deadlines, or none at all, break this rule.',
    check: (_a, text) => {
      const m = PAYMENT.exec(text);
      if (!m) return 'The contract gives no payment deadline.';
      return (Number(m[1]) || WORDS[m[1].toLowerCase()]) > 30 ? m[0].trim() : null;
    },
  },
  { id: 'cap', title: 'What I can owe has a limit', hint: 'The contract must cap your liability.', check: protection('cap', 'No limit on liability was found.') },
  {
    id: 'ownpaid',
    title: 'My work is mine until it is paid',
    hint: 'Ownership must move only after payment.',
    check: (a) => {
      const ip = a.findings.find((f) => f.id === 'ip');
      return ip && !/paid|payment|paiement|payé/i.test(ip.excerpt) ? ip.excerpt : null;
    },
  },
  { id: 'nocompete', title: 'No non-compete', hint: 'You stay free to take other clients.', check: clause('noncompete') },
  { id: 'nochange', title: 'They cannot change the deal alone', hint: 'Changes need both signatures.', check: clause('unilateral') },
  { id: 'norenew', title: 'It never renews by itself', hint: 'You choose to continue, or it ends.', check: clause('renewal') },
  { id: 'notice', title: 'There is a notice period', hint: 'Nobody can leave from one day to the next.', check: protection('notice', 'No notice period was found.') },
  { id: 'late', title: 'Late payment has a cost', hint: 'Interest or a fee if they pay late.', check: protection('late', 'No interest or fee for late payment was found.') },
];
export const DEFAULT_RULES = ['pay30', 'cap', 'ownpaid', 'nocompete'];

export const brokenRules = (ids: string[], analysis: Analysis, text: string) =>
  HOUSE_RULES.filter((r) => ids.includes(r.id)).flatMap((r) => {
    const proof = r.check(analysis, text);
    return proof ? [{ id: r.id, title: r.title, proof }] : [];
  });
