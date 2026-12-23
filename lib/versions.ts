import { findClauses } from './analyzer';
import { passages } from './search';

export interface Change {
  kind: 'changed' | 'added' | 'removed';
  before: string;
  after: string;
  /** Set when the new wording brings in a risk that was not there before. */
  risk?: string;
}

const words = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\d]+/gu) ?? []);
function likeness(a: Set<string>, b: Set<string>) {
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / (a.size + b.size - shared || 1);
}
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

/** What moved between two versions of a contract, passage by passage. */
export function compareVersions(before: string, after: string): Change[] {
  const old = passages(before).map((p) => ({ text: flat(p.text), words: words(p.text), used: false }));
  const next = passages(after).map((p) => ({ text: flat(p.text), words: words(p.text), match: -1 }));

  for (const n of next) {
    const same = old.findIndex((o) => !o.used && o.text === n.text);
    if (same >= 0) (old[same].used = true), (n.match = same);
  }
  // The closest passages first, so that one clause cannot take the partner of another.
  const pairs = next.flatMap((n, i) => (n.match >= 0 ? [] : old.flatMap((o, j) => (o.used ? [] : [{ i, j, score: likeness(n.words, o.words) }])))).filter((p) => p.score > 0.35).sort((a, b) => b.score - a.score);
  for (const { i, j } of pairs) if (next[i].match < 0 && !old[j].used) (next[i].match = j), (old[j].used = true);

  const known = new Set(findClauses(before).map((f) => f.id));
  const riskIn = (text: string) => findClauses(text).find((f) => f.severity === 'high' && !known.has(f.id))?.title;

  const changes: Change[] = [];
  for (const n of next) {
    const partner = old[n.match];
    if (partner?.text === n.text) continue;
    const risk = riskIn(n.text);
    changes.push({ kind: partner ? 'changed' : 'added', before: partner?.text ?? '', after: n.text, ...(risk ? { risk } : {}) });
  }
  for (const o of old) if (!o.used) changes.push({ kind: 'removed', before: o.text, after: '' });
  return changes;
}
