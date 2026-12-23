// The parts of the assistant that need no AI. They also run in the browser.
import type { Analysis } from './analyzer';
import { search } from './search';

export interface Answer {
  answer: string;
  quotes: string[];
  source: 'ai' | 'search';
}

export function searchAnswer(text: string, question: string): Answer {
  const quotes = search(text, question, 3).map((p) => p.text);
  return {
    answer: quotes.length ? 'These passages match your question best:' : 'Nothing in the contract matches these words. Try others, such as "payment" or "notice".',
    quotes,
    source: 'search',
  };
}

export interface Email {
  subject: string;
  body: string;
}
export const TONES = ['friendly', 'firm', 'short'] as const;
export type Tone = (typeof TONES)[number];

export interface Wish {
  title: string;
  now?: string;
  want: string;
}

const count = (n: number) => (n === 1 ? 'one point' : `${n} points`);

export function emailTemplate(wishes: Wish[], tone: Tone = 'friendly'): Email {
  const n = wishes.length;
  if (tone === 'short')
    return { subject: `Contract: ${count(n)} to change`, body: `Hello,\n\nBefore I sign, could we change ${count(n)}?\n\n${wishes.map((w) => `- ${w.title}: ${w.want}`).join('\n')}\n\nThank you,` };
  const points = wishes.map((w, i) => `${i + 1}. ${w.title}${w.now ? `\n   Now: "${w.now}"` : ' (missing)'}\n   ${tone === 'firm' ? 'Needed' : 'My suggestion'}: ${w.want}`).join('\n\n');
  return tone === 'firm'
    ? { subject: `Contract: ${count(n)} to change before signing`, body: `Hello,\n\nI have read the contract. I cannot sign it as it is: ${n === 1 ? 'this point has' : `these ${n} points have`} to change first.\n\n${points}\n\nPlease send me a new version with these changes. I will sign it as soon as they are in.\n\nBest regards,` }
    : { subject: 'Contract: a few points before I sign', body: `Hello,\n\nThank you for sending the contract. I read it carefully, and I would like to settle ${count(n)} before signing:\n\n${points}\n\nAre these changes fine for you? I am happy to talk them through on a short call.\n\nBest regards,` };
}

/** The points picked in the review, with the new wording when there is one. */
export const wishesFor = ({ findings, protections }: Pick<Analysis, 'findings' | 'protections'>, ids: string[], missing: string[], wording: Record<string, string> = {}): Wish[] => [
  ...findings.filter((f) => ids.includes(f.id)).map((f) => ({ title: f.title, now: f.excerpt, want: wording[f.id] ? `"${wording[f.id]}"` : f.ask })),
  ...protections.filter((p) => !p.present && missing.includes(p.id)).map((p) => ({ title: p.title, want: `"${p.clause}"` })),
];
