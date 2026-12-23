export interface ContractDate {
  id: string;
  label: string;
  /** yyyy-mm-dd */
  date: string;
}

const MONTHS = ['january|janvier', 'february|février', 'march|mars', 'april|avril', 'may|mai', 'june|juin', 'july|juillet', 'august|août', 'september|septembre', 'october|octobre', 'november|novembre', 'december|décembre'];
const NUMBERS: Record<string, number> = { one: 1, un: 1, une: 1, two: 2, deux: 2, three: 3, trois: 3, six: 6, twelve: 12, douze: 12, thirty: 30, trente: 30, sixty: 60, soixante: 60, ninety: 90, 'quatre-vingt-dix': 90 };
const COUNT = `(?<!\\d)\\d{1,4}|${Object.keys(NUMBERS).join('|')}`;
const number = (s: string) => Number(s) || NUMBERS[s.toLowerCase()] || 0;
const month = MONTHS.join('|');
const DATE = new RegExp(`(\\d{1,2})(?:er|st|nd|rd|th)?\\s(${month})\\s(\\d{4})|(${month})\\s(\\d{1,2}),?\\s(\\d{4})|(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})[/.](\\d{1,2})[/.](\\d{4})`, 'gi');

const iso = (d: Date) => d.toISOString().slice(0, 10);
const day = (y: number, m: number, d: number) => {
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 ? iso(date) : null; // 31 February is not a date
};
const monthOf = (name: string) => MONTHS.findIndex((m) => m.split('|').includes(name.toLowerCase())) + 1;

export const addDays = (date: string, days: number) => iso(new Date(Date.parse(date) + days * 86_400_000));
export function addMonths(date: string, months: number) {
  const d = new Date(date);
  const wanted = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(wanted, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return iso(d);
}
export const daysUntil = (date: string, today = iso(new Date())) => Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
export const showDate = (date: string) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const LABELS: [RegExp, string][] = [
  [/trial|probation|période d.essai/i, 'Trial period ends'],
  [/expir|ends? on|until|jusqu|prend fin|échéance|terme/i, 'Contract ends'],
  [/pay|invoice|facture|règlement/i, 'Payment'],
  [/made on|start|begin|commenc|effective|signed|débute|prend effet|à compter/i, 'Contract starts'],
];

/** Dates written in the contract, plus the two that people miss: when it ends and the last day to stop it. */
export function suggestDates(source: string): ContractDate[] {
  const text = source.replace(/\s+/g, ' ');
  const found: ContractDate[] = [];
  const add = (label: string, date: string | null) => date && !found.some((f) => f.date === date && f.label === label) && found.push({ id: `${label}-${date}`.toLowerCase().replace(/\W+/g, '-'), label, date });

  for (const m of text.matchAll(DATE)) {
    if (found.length > 200) break; // a file made of dates only
    const date = m[1] ? day(+m[3], monthOf(m[2]), +m[1]) : m[4] ? day(+m[6], monthOf(m[4]), +m[5]) : m[7] ? day(+m[7], +m[8], +m[9]) : day(+m[12], +m[11], +m[10]);
    const before = text.slice(Math.max(0, m.index - 70), m.index).split(/[.;]\s/).at(-1)!;
    add(LABELS.find(([p]) => p.test(before))?.[1] ?? 'Date in the contract', date);
  }

  const start = found.find((f) => f.label === 'Contract starts');
  const term = new RegExp(`(?:term|runs?|duration|period|durée|conclu|valable)[^.;]{0,40}?(${COUNT})\\s(months?|years?|mois|ans?|années?)`, 'i').exec(text);
  if (start && term && !found.some((f) => f.label === 'Contract ends')) add('Contract ends', addMonths(start.date, number(term[1]) * (/^(year|an)/i.test(term[2]) ? 12 : 1)));

  const end = found.find((f) => f.label === 'Contract ends');
  const renews = /renew|reconduction|reconduit|renouvel/i.test(text);
  const notice = new RegExp(`(${COUNT})\\s(?:calendar |business )?(days?|months?|jours?|mois)(?:'|’)?\\s(?:of\\s|written\\s)*(?:notice|before the end|de préavis|avant)|(?:notice|préavis)[^.;]{0,25}?(${COUNT})\\s(days?|months?|jours?|mois)`, 'i').exec(text);
  if (end && renews) {
    const amount = notice ? number(notice[1] ?? notice[3]) : 0;
    const unit = notice?.[2] ?? notice?.[4] ?? 'days';
    add('Last day to stop it', /^mo/i.test(unit) ? addMonths(end.date, -amount) : addDays(end.date, -amount));
  }
  return found.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
}

const escape = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** A calendar file. Each date rings two weeks before and one day before. */
export function toIcs(events: (ContractDate & { contract: string; key: string })[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const alarm = (days: number) => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:LexiScan', `TRIGGER:-P${days}D`, 'END:VALARM'];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LexiScan//Dates//EN'];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.key}@lexiscan`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(e.date, 1).replace(/-/g, '')}`, `SUMMARY:${escape(`${e.label}: ${e.contract}`)}`, ...alarm(14), ...alarm(1), 'END:VEVENT');
  }
  // Lines longer than 75 bytes must be folded.
  const fold = (line: string) => line.match(/.{1,60}/gu)!.join('\r\n ');
  return [...lines, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
