const STOP = new Set('the and for are was with that this from have has not can you your what when who how does did will much many there any les des une est que qui dans pour par sur avec mon mes quand quel quelle combien'.split(' '));

// "terminate", "termination" and "terminated" should match, so compare the first six letters.
const tokens = (text: string) => (text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[a-z0-9]{3,}/g) ?? []).filter((t) => !STOP.has(t)).map((t) => t.slice(0, 6));

const SYNONYMS: Record<string, string[]> = {
  pay: ['fees', 'payabl', 'invoic', 'eur', 'amount'], paid: ['fees', 'payabl', 'invoic'], cost: ['fees', 'amount'], price: ['fees', 'amount'],
  leave: ['termin', 'notice'], quit: ['termin', 'notice'], stop: ['termin'], cancel: ['termin', 'renew'], end: ['termin', 'expire'],
  own: ['intell', 'proper', 'belong'], owns: ['intell', 'proper', 'belong'], compet: ['compet'], long: ['months', 'term', 'years'], law: ['govern', 'jurisd'], renew: ['renewe', 'renewa'],
};

export interface Passage {
  text: string;
  start: number;
  score: number;
}

/** Splits a contract into short passages, at sentences or blank lines. */
export function passages(text: string): Omit<Passage, 'score'>[] {
  const out: Omit<Passage, 'score'>[] = [];
  for (const m of text.matchAll(/[^\n.;]+(?:[.;](?!\s)[^\n.;]*|\n(?![^\S\n]{0,200}\n)[^\n.;]*)*[.;]?/g)) {
    const previous = out.at(-1);
    if (previous && previous.text.length < 60) previous.text = text.slice(previous.start, m.index + m[0].length);
    else if (m[0].trim()) out.push({ text: m[0], start: m.index });
  }
  return out.map((p) => ({ start: p.start + (p.text.length - p.text.trimStart().length), text: p.text.trim() }));
}

/** BM25 ranking: the passages that best match a question. */
export function search(text: string, question: string, limit = 3): Passage[] {
  const docs = passages(text).map((p) => ({ ...p, words: tokens(p.text) }));
  if (!docs.length) return [];
  const average = docs.reduce((n, d) => n + d.words.length, 0) / docs.length || 1;
  const raw = question.toLowerCase().match(/[a-z]+/g) ?? [];
  const query = new Set([...tokens(question), ...raw.flatMap((w) => SYNONYMS[w] ?? [])]);
  return docs
    .map(({ words, ...p }) => {
      let score = 0;
      for (const term of query) {
        const count = words.filter((w) => w === term).length;
        if (!count) continue;
        const df = docs.filter((d) => d.words.includes(term)).length;
        score += Math.log(1 + (docs.length - df + 0.5) / (df + 0.5)) * ((count * 2.2) / (count + 1.2 * (0.25 + (0.75 * words.length) / average)));
      }
      return { ...p, score };
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

const squash = (s: string) => s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D"]/g, '').replace(/\s+/g, ' ').trim();

/** Keeps only the quotes that really are in the contract: a model can invent them. */
export const realQuotes = (quotes: string[], text: string) => {
  const source = squash(text);
  return quotes.filter((q) => q.trim().length >= 12 && source.includes(squash(q).replace(/[.;,]$/, '')));
};
