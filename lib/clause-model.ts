import model from './clause-model.json';

// A small model trained on the clauses that lawyers marked in 360 contracts (CUAD, by The Atticus Project, CC BY 4.0).
// See scripts/train-clauses.py and "How good is it" in the README. It only reads English.

export type ModelClause = keyof typeof model.clauses;
export interface Hit {
  start: number;
  end: number;
  /** How far above its limit. More is surer. */
  margin: number;
}

const TERMS = new Map(model.terms.map((t, i) => [t, i]));
const RARE = model.rare;
const CLAUSES = Object.entries(model.clauses).map(([id, c]) => ({ id: id as ModelClause, base: c.bias - c.limit, w: c.w as Record<string, number> }));

/** Sentences, with their place in the text. Must cut like scripts/train-clauses.py does. */
export function sentences(text: string): [number, number][] {
  const out: [number, number][] = [];
  let from = 0;
  const add = (to: number) => {
    let a = from;
    while (to - a > 700) {
      const space = text.lastIndexOf(' ', a + 600);
      const cut = space > a ? space : a + 600;
      out.push([a, cut]);
      a = cut;
    }
    if (to - a >= 25) out.push([a, to]);
    else if (out.length && out[out.length - 1][1] >= a - 3) out[out.length - 1][1] = to;
  };
  for (const m of text.matchAll(/(?<=[.;])\s+(?=[A-Z("0-9])|\n\s*\n/g)) {
    add(m.index);
    from = m.index + m[0].length;
  }
  add(text.length);
  return out;
}

/** The words, pairs and triplets of a sentence that the model knows. */
function features(sentence: string): number[] {
  const words = sentence.toLowerCase().replace(/\d+/g, '#').match(/[a-z]+|#/g) ?? [];
  const found = new Set<number>();
  for (let i = 0; i < words.length; i++) {
    let term = '';
    for (let n = 0; n < 3 && i + n < words.length; n++) {
      term = n ? `${term} ${words[i + n]}` : words[i];
      const id = TERMS.get(term);
      if (id !== undefined) found.add(id);
    }
  }
  return [...found];
}

/** The best sentence for each kind of clause that the contract contains. */
export function readClauses(text: string): Partial<Record<ModelClause, Hit>> {
  const best: Partial<Record<ModelClause, Hit>> = {};
  for (const [start, end] of sentences(text)) {
    const x = features(text.slice(start, end));
    if (!x.length) continue;
    const unit = 1 / Math.sqrt(x.reduce((sum, i) => sum + RARE[i] ** 2, 0));
    for (const { id, base, w } of CLAUSES) {
      let sum = 0;
      for (const i of x) sum += (w[i] ?? 0) * RARE[i];
      const margin = base + sum * unit;
      if (margin > (best[id]?.margin ?? 0)) best[id] = { start, end, margin };
    }
  }
  return best;
}
