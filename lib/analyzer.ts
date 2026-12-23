import { readClauses, type Hit, type ModelClause } from './clause-model';
import { isFrench } from './language';

export type Severity = 'high' | 'medium' | 'low';

/** A clause worth a second look. `start`/`end` are positions in the contract's text. */
export interface Finding {
  id: string;
  title: string;
  severity: Severity;
  why: string;
  ask: string;
  start: number;
  end: number;
  excerpt: string;
}

/** A protection the contract should have, with a clause to propose when it is missing. */
export interface Protection {
  id: string;
  title: string;
  present: boolean;
  why: string;
  clause: string;
}

export interface Facts {
  parties: string[];
  amounts: string[];
  dates: string[];
  periods: string[];
}

export interface Analysis {
  score: 'Low' | 'Medium' | 'High';
  summary: string;
  findings: Finding[];
  protections: Protection[];
  facts: Facts;
}

type Advice = Pick<Finding, 'id' | 'title' | 'severity' | 'why' | 'ask'>;
interface Rule extends Advice {
  pattern: RegExp;
}

// `\b` ignores accents, so French words need these edges.
const word = (source: string) => new RegExp(`(?<!\\p{L})(?:${source})(?!\\p{L})`, 'iu');

// Every repeat has a maximum: otherwise a file full of digits keeps the server busy for minutes.
// English and French. Never add the `g` flag: exec() then keeps its position between calls, and
// every second analysis on the same server misses clauses.
const RULES: Rule[] = [
  { id: 'indemnity', title: 'You cover their losses', severity: 'high', pattern: word('indemnif\\w*|hold harmless|indemnis\\w*|garantir? .{0,30}contre tou\\w+ (?:recours|réclamation\\w*)'), why: 'You may have to pay for claims made by other people, sometimes with no upper limit.', ask: 'Cap it at the fees paid under this contract, and limit it to damage you caused.' },
  { id: 'unlimited', title: 'No limit on what you owe', severity: 'high', pattern: word('unlimited liability|without (?:any )?limit(?:ation)?|sans (?:aucune )?limit\\w*(?: de (?:montant|responsabilité))?|responsabilité illimitée'), why: 'One mistake could cost more than the whole contract pays you.', ask: 'Ask for a maximum, for example the fees of the last 12 months.' },
  { id: 'unilateral', title: 'They can change the deal alone', severity: 'high', pattern: word('unilateral(?:ly)?|(?:at|in) its sole discretion|unilatérale(?:ment)?|à sa seule discrétion'), why: 'The other side can change what you agreed without asking you.', ask: 'Require written agreement from both sides for any change.' },
  { id: 'noncompete', title: 'You cannot work with competitors', severity: 'high', pattern: word('non.?compet(?:e|ition|ing)|non.?concurrence'), why: 'It can stop you from taking other clients, even after the contract ends.', ask: 'Shorten it, name the competitors, limit the area, or ask to be paid for it.' },
  { id: 'penalty', title: 'Fixed penalties', severity: 'high', pattern: word('penalt(?:y|ies)|liquidated damages|pénalités?|clause pénale|dommages.intérêts forfaitaires'), why: 'You owe a set amount if something goes wrong, whatever the real damage.', ask: 'Ask for a grace period and a maximum total.' },
  { id: 'irrevocable', title: 'You cannot take it back', severity: 'high', pattern: word('irrevocabl[ey]|irrévocable(?:ment)?|in perpetuity|à perpétuité'), why: 'Once signed, this right or promise is gone for good.', ask: 'Limit it in time, or link it to being paid in full.' },
  { id: 'renewal', title: 'It renews by itself', severity: 'medium', pattern: word('automatic(?:ally)?.{0,3}renew(?:al|s|ed)?|auto.?renew(?:al|s)?|tacite reconduction|(?:reconduit|renouvelé)\\w* (?:tacitement|automatiquement)|renouvellement automatique'), why: 'You stay bound for another period if you forget to cancel in time.', ask: 'Ask for a reminder before renewal, or a contract that ends unless both sides renew.' },
  { id: 'ip', title: 'Who owns the work', severity: 'medium', pattern: word('intellectual property|work(?:s)? made for hire|work product|propriété intellectuelle|cession des droits|droits d.auteur'), why: 'Your work, and sometimes your older tools, may belong to the other side.', ask: 'Transfer the rights only once you are paid, and keep what you made before.' },
  { id: 'exclusive', title: 'Exclusivity', severity: 'medium', pattern: word('exclusiv(?:e|ely|ity)|exclusivité|à titre exclusif'), why: 'You may not be allowed to work with anyone else on this.', ask: 'Limit it to a product, an area or a short period.' },
  { id: 'arbitration', title: 'Disputes stay out of court', severity: 'medium', pattern: word('arbitrat(?:e|ion|or)|arbitrage|clause compromissoire'), why: 'You give up the right to go to a normal court, and arbitration can be expensive.', ask: 'Ask who pays, where it happens, and for mediation first.' },
  { id: 'waiver', title: 'You give up a right', severity: 'medium', pattern: word('waive[rs]?|renonc(?:e|er|iation)(?: à (?:tout|tous|son|ses))?'), why: 'You agree in advance not to use a right that you have.', ask: 'Name the exact right, or remove the clause.' },
  { id: 'assignment', title: 'Who can hand over the contract', severity: 'medium', pattern: word('assign(?:able|ment)?(?: (?:this|the) (?:agreement|contract))|assignable|céder (?:le|ce|tout ou partie d\\w+) (?:présent )?contrat|cession du (?:présent )?contrat'), why: 'You could end up bound to a company you did not choose.', ask: 'Require your written consent first.' },
  { id: 'termination', title: 'How it can end', severity: 'medium', pattern: word('terminat(?:e[sd]?|ion|ing)|résili(?:er|é|ation)|rupture (?:du|anticipée)'), why: 'Check that you can leave on the same terms as they can.', ask: 'Ask for the same notice on both sides, and payment for the work already done.' },
  { id: 'liability', title: 'Responsibility for damage', severity: 'medium', pattern: word('liabilit(?:y|ies)|liable|responsabilité'), why: 'This decides who pays when something goes wrong.', ask: 'Make sure that it is capped and works both ways.' },
  { id: 'confidentiality', title: 'Confidentiality', severity: 'low', pattern: word('confidential(?:ity)?|non.?disclosure|confidentialité|confidentiel\\w*|secret professionnel'), why: 'You must keep information secret. The length and exceptions matter.', ask: 'Add an end date, and keep the right to show the work in your portfolio.' },
  { id: 'law', title: 'Which law applies', severity: 'low', pattern: word('governing law|governed by the laws?|jurisdiction|droit applicable|loi applicable|tribunaux compétents|régi par (?:le droit|la loi)'), why: 'A dispute may have to be handled in another country.', ask: 'Ask for your own country, or a neutral one.' },
  { id: 'majeure', title: 'Events nobody controls', severity: 'low', pattern: word('force majeure|act of god'), why: 'It excuses both sides when something exceptional happens.', ask: 'Check that work already done is still paid.' },
];

/** Kinds that only the trained model can find. */
const LEARNED: Advice[] = [
  { id: 'nosolicit', title: 'You cannot hire their people', severity: 'medium', why: 'You may not offer work to their staff, sometimes even if they apply to you.', ask: 'Limit it to 12 months and to people you met on this project, and allow public job ads.' },
  { id: 'nosue', title: 'You promise not to go to court', severity: 'medium', why: 'You agree not to bring a claim or to contest their rights.', ask: 'Limit it to the exact claims you mean to give up.' },
  { id: 'minimum', title: 'You must buy or deliver a minimum', severity: 'medium', why: 'You owe the minimum even if the need goes away.', ask: 'Ask for a lower minimum, or the right to reduce it with notice.' },
  { id: 'after', title: 'Duties that go on after the end', severity: 'medium', why: 'Some work or promises continue once the contract is over.', ask: 'Set an end date for each one, and a price for any work.' },
  { id: 'audit', title: 'They can check your books', severity: 'medium', why: 'They may look at your records or visit you.', ask: 'Ask for notice, once a year at most, at their own cost.' },
  { id: 'insurance', title: 'You must be insured', severity: 'low', why: 'You need a policy with the cover it names. It costs money every year.', ask: 'Check the amount with your insurer before you sign.' },
  { id: 'control', title: 'If a company is sold', severity: 'medium', why: 'The contract can end or change when one side gets a new owner.', ask: 'Ask for notice, and to keep the contract on the same terms.' },
  { id: 'firstright', title: 'They get the first offer', severity: 'medium', why: 'Before you sell or sign with someone else, you must offer it to them. It can slow you down or lower your price.', ask: 'Give them a short time to answer, such as 15 days, and end the right with the contract.' },
  { id: 'warranty', title: 'How long you guarantee it', severity: 'medium', why: 'You repair or replace the work for free during this time.', ask: 'Set a clear end, such as 90 days, and leave out changes made by others.' },
  { id: 'share', title: 'Part of the income is shared', severity: 'low', why: 'A share of the sales or profit goes to the other side.', ask: 'Define exactly which income counts, and when it is paid.' },
];

/** The model's name for each kind, and ours. */
const FROM_MODEL: Partial<Record<ModelClause, string>> = {
  uncapped: 'unlimited', noncompete: 'noncompete', exclusive: 'exclusive', renewal: 'renewal', ip: 'ip', assignment: 'assignment', convenience: 'termination', law: 'law', penalty: 'penalty', perpetual: 'irrevocable',
  audit: 'audit', minimum: 'minimum', nosolicit: 'nosolicit', nosue: 'nosue', insurance: 'insurance', after: 'after', share: 'share', control: 'control', firstright: 'firstright', warranty: 'warranty',
};
/** Where the word search is as trustworthy as the model, it may add what the model missed. In a short contract it always may. */
const TRUSTED = ['noncompete', 'renewal', 'assignment', 'law'];
const SHORT = 12_000;

const PROTECTIONS: (Omit<Protection, 'present'> & { pattern: RegExp })[] = [
  { id: 'payment', title: 'Payment deadline', pattern: word('(?:payable|paid|payment|due).{0,40}(?:within|days)|net \\d{2}|(?:payable|payé|paiement|règlement).{0,60}jours'), why: 'Without a date, nobody is late.', clause: 'Each invoice is payable within 30 days of its date.' },
  { id: 'late', title: 'Late payment interest', pattern: word('late (?:payment|fee)s?|interest.{0,40}(?:overdue|late)|(?:pénalités|intérêts) de retard|retard de paiement'), why: 'It gives the client a reason to pay on time.', clause: 'Late amounts carry interest at the highest rate allowed by law, plus recovery costs.' },
  { id: 'cap', title: 'Limit on liability', pattern: word('(?:liability|responsabilité).{0,120}(?:limited to|not exceed|capped|maximum|limitée? à|plafonn\\w+|ne (?:pourra|saurait|peut) (?:pas )?(?:excéder|dépasser))'), why: 'It protects you from owing more than you earned.', clause: 'Each party\'s total liability is limited to the fees paid in the 12 months before the event.' },
  { id: 'notice', title: 'Notice before ending', pattern: word('(?<!\\d)\\d{1,4} (?:calendar |business |working )?(?:days|months?).{0,20}notice|notice of.{0,20}\\d{1,4}|préavis'), why: 'It gives you time to find other work.', clause: 'Either party may end this agreement with 30 days\' written notice. Work done until then is paid.' },
  { id: 'scope', title: 'What you deliver', pattern: word('scope of (?:work|services?)|deliverables?|statement of work|services? described|project order|livrables?|cahier des charges|objet du contrat|périmètre'), why: 'It stops the work from growing for the same price.', clause: 'The services are those listed in Appendix 1. Anything else is quoted separately.' },
  { id: 'data', title: 'Personal data', pattern: word('gdpr|data protection|personal data|rgpd|données (?:à caractère )?personnel\\w*'), why: 'Needed if you handle information about people.', clause: 'Each party processes personal data only for this agreement and in line with data protection law.' },
];

const MAX_EXCERPT = 320;

/** The sentence around a match. A bare clause title ("Termination.") also takes the next sentence. */
function sentenceAt(text: string, index: number, length: number): [number, number] {
  const last = [...text.slice(0, index).matchAll(/[.;]\s|\n\s*\n/g)].at(-1);
  const start = Math.max(last ? last.index + last[0].length : 0, index - 200);
  let end = index + length;
  do {
    const stop = text.slice(end).search(/[.;](\s|$)|\n\s*\n/);
    end = stop === -1 ? text.length : end + stop + 1;
  } while (end < text.length && end - start < 40);
  while (end > start && /\s/.test(text[end - 1])) end--;
  return [start, Math.min(end, start + MAX_EXCERPT)];
}

/** Cuts a long sentence around the clause, so that the highlight stays readable. */
function trim(text: string, { start, end }: Hit): [number, number] {
  while (/\s/.test(text[start])) start++;
  // The number of a clause belongs to the clause after it: "…within 45 days. 3. The Contractor…"
  start -= /(?:^|\s)(\d{1,3}[.)]\s*)$/.exec(text.slice(Math.max(0, start - 7), start))?.[1].length ?? 0;
  end = start + text.slice(start, end).replace(/\s+\d{1,3}[.)](?:\s\p{Lu}[\p{L} ’'-]{2,30}\.?)?\s*$/u, '').length;
  return [start, Math.min(end, start + 600)];
}

export const KIND_COUNT = RULES.length + LEARNED.length;

export function findClauses(text: string): Finding[] {
  const found: { rule: Advice; at: [number, number] }[] = [];
  const french = isFrench(text);
  const read = french ? {} : readClauses(text);
  const hits = new Map(Object.entries(read).flatMap(([k, hit]) => (FROM_MODEL[k as ModelClause] ? [[FROM_MODEL[k as ModelClause], hit] as const] : [])));
  const learned = new Set(Object.values(FROM_MODEL));
  for (const rule of [...RULES, ...LEARNED] as (Advice & Partial<Rule>)[]) {
    const hit = hits.get(rule.id);
    if (hit) {
      found.push({ rule, at: trim(text, hit) });
      continue;
    }
    if (!rule.pattern) continue;
    if (learned.has(rule.id) && !french && text.length > SHORT && !TRUSTED.includes(rule.id)) continue;
    const match = rule.pattern.exec(text);
    if (match) found.push({ rule, at: sentenceAt(text, match.index, match[0].length) });
  }

  const findings = found.map(({ rule: { id, title, severity, why, ask }, at: [start, end] }): Finding => {
    const excerpt = text.slice(start, end).replace(/\s+/g, ' ').trim();
    const mutual = /\b(each party|either party|neither party|both parties|mutual(ly)?)\b|chaque partie|(?:l.une ou l.autre|les deux|chacune|aucune) des parties|mutuel/i.test(excerpt);
    // A renewal that needs a decision is not a trap.
    const chosen = id === 'renewal' && !/automatic|unless|tacit|auto.?renew|sauf|automatique/i.test(excerpt);
    return {
      id,
      title: chosen ? 'How it can be renewed' : title,
      severity: mutual || chosen ? 'low' : severity,
      why: mutual ? `${why} Here it applies to both sides, which is fairer.` : chosen ? 'It goes on only if somebody decides so. Check who, and until when.' : why,
      ask,
      start,
      end,
      excerpt,
    };
  });
  const order: Severity[] = ['high', 'medium', 'low'];
  return findings.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity) || a.start - b.start);
}

export const checkProtections = (text: string): Protection[] =>
  PROTECTIONS.map(({ pattern, ...p }) => ({ ...p, present: pattern.test(text) || (p.id === 'cap' && !isFrench(text) && Boolean(readClauses(text).cap)) }));

const unique = (values: string[], max: number) => [...new Set(values.map((v) => v.replace(/\s+/g, ' ').trim()))].slice(0, max);

export function findFacts(text: string): Facts {
  const flat = text.replace(/\s+/g, ' ');
  const between = /\b(?:between|entre)\s+(?:the undersigned:?\s+)?(.{2,80}?)(?:\s*\([^)]*\))?,?\s+(?:and|et)\s+(.{2,80}?)(?=\s*\(|[.,;]|\s(?:is|est|hereby)\b)/i.exec(flat);
  const month = 'January|February|March|April|May|June|July|August|September|October|November|December|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre';
  return {
    parties: between ? unique([between[1], between[2]], 2) : [],
    amounts: unique([...flat.matchAll(/(?:[$€£]\s?\d[\d.,\s]{0,18}\d|(?<!\d)\d[\d.,\s]{0,18}\s?(?:€|EUR|USD|GBP|TND|DT|dollars|euros|dinars)(?!\p{L})(?:\s(?:per|par|\/)\s?\p{L}+)?)/giu)].map((m) => m[0]), 5),
    dates: unique([...flat.matchAll(new RegExp(`\\b(?:\\d{1,2}(?:er|st|nd|rd|th)?\\s(?:${month})\\s\\d{4}|(?:${month})\\s\\d{1,2},?\\s\\d{4}|\\d{1,2}[/.]\\d{1,2}[/.]\\d{4}|\\d{4}-\\d{2}-\\d{2})`, 'gi'))].map((m) => m[0]), 5),
    periods: unique([...flat.matchAll(/\b(?:\d+|one|two|three|six|twelve|twenty.four|un|deux|trois|douze)\s(?:calendar |business )?(?:days?|weeks?|months?|years?|jours?|semaines?|mois|ans?|années?)(?!\p{L})(?:\s(?:notice|de préavis))?/giu)].map((m) => m[0]), 6),
  };
}

export function scoreOf(findings: Finding[]): Analysis['score'] {
  const points = findings.reduce((sum, f) => sum + { high: 3, medium: 1, low: 0 }[f.severity], 0);
  return points >= 8 ? 'High' : points >= 3 ? 'Medium' : 'Low';
}

function summarize(findings: Finding[], protections: Protection[], facts: Facts): string {
  const high = findings.filter((f) => f.severity === 'high');
  const missing = protections.filter((p) => !p.present);
  const names = (items: { title: string }[]) => items.map((i) => i.title.toLowerCase()).join(', ');
  return [
    facts.parties.length === 2 ? `A contract between ${facts.parties.join(' and ')}.` : '',
    high.length ? `Look at ${high.length === 1 ? 'this' : `these ${high.length}`} first: ${names(high)}.` : 'No clause stands out as high risk.',
    missing.length ? `Not found in the text: ${names(missing)}.` : 'The usual protections are there.',
  ].filter(Boolean).join(' ');
}

/** Everything here is rule-based: no key, no network, and it also runs in the browser. */
export function analyze(text: string): Analysis {
  const findings = findClauses(text);
  const protections = checkProtections(text);
  const facts = findFacts(text);
  return { score: scoreOf(findings), summary: summarize(findings, protections, facts), findings, protections, facts };
}
