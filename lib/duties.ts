import { sentences } from './clause-model';

/** Something that one side has to do, with its deadline when there is one. */
export interface Duty {
  who: string;
  text: string;
  deadline: string;
}

const BOTH = 'Both sides';
const EVERYONE = /^(?:each|either|both|neither|the|all|chaque|les|aucune)?\s*(?:part(?:y|ies)|parties?)$/i;
// A word that starts with a capital, or a name in capitals, then a verb that creates a duty.
const WHO = "((?:(?:[Tt]he|[Ee]ach|[Ee]ither|[Bb]oth|[Aa]ll|[Ll]e|[Ll]a|[Ll]es|[Cc]haque)\\s+|[Ll][’'])?(?:\\p{Lu}[\\p{L}&.-]*(?:\\s\\p{Lu}[\\p{L}&.-]*){0,3}|part(?:y|ies)|parties?))";
const VERB = "(?:,[^,.;]{3,60},)?\\s+(shall not|shall|must not|must|will not|will|agrees? (?:not )?to|undertakes? to|is (?:not )?(?:required|obliged) to|doit|doivent|devra|devront|ne doit pas|s[’']engage(?:nt)? à|est tenue? de)\\s+(.+)";
const DUTY = new RegExp(`${WHO}${VERB}`, 'su');
const NOT_A_SIDE = /^(?:this|the)?\s*(?:agreement|contract|contrat|notice|notices|section|article|term|fees?|services?|exhibit|schedule|clause|invoices?|payment|work|law|nothing|it|présent contrat|prix|article)\b/i;
const DEADLINE = /\b(?:within|no later than|at least|before|by|dans (?:un délai de|les)|sous|avant le|au plus tard)\s+(?:the\s+)?(?:\w+\s){0,3}?(?:\(?\d+\)?\s)?(?:calendar |business |working )?(?:hours?|days?|weeks?|months?|years?|heures?|jours?|semaines?|mois|ans?)\b(?:\s(?:ouvrés|of [^,.;]{3,40}|before [^,.;]{3,40}|after [^,.;]{3,40}))?/iu;

export function findDuties(text: string, max = 60): Duty[] {
  const duties: Duty[] = [];
  for (const [start, end] of sentences(text)) {
    const sentence = text.slice(start, end).replace(/\s+/g, ' ').replace(/\s\d{1,3}[.)](?:\s\p{Lu}[\p{L} ’'-]{2,30}\.?)?\s*$/u, '').trim();
    const match = DUTY.exec(sentence);
    if (!match) continue;
    const name = match[1].replace(/^(?:the|le|la|les|l[’'])\s*/i, '').trim();
    if (NOT_A_SIDE.test(name)) continue;
    const who = EVERYONE.test(match[1].trim()) ? BOTH : name[0].toUpperCase() + name.slice(1);
    const duty = `${match[2]} ${match[3]}`;
    duties.push({ who, text: duty.length > 260 ? `${duty.slice(0, 257).replace(/\s\S*$/, '')}…` : duty, deadline: DEADLINE.exec(sentence)?.[0] ?? '' });
    if (duties.length === max) break;
  }
  return duties;
}

/** The sides with the most duties first. A name that comes up once in a long list is usually not a side. */
export function bySide(duties: Duty[]): [string, Duty[]][] {
  const sides = new Map<string, Duty[]>();
  for (const d of duties) sides.set(d.who, [...(sides.get(d.who) ?? []), d]);
  const all = [...sides].sort((a, b) => b[1].length - a[1].length);
  return duties.length > 12 ? all.filter(([, list]) => list.length > 1) : all;
}
