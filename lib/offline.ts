// The parts of the assistant that need no AI. They also run in the browser.
import type { Analysis, Finding, Protection } from './analyzer';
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

export function emailTemplate(findings: Finding[], missing: Protection[]): Email {
  const lines = [
    ...findings.map((f, i) => `${i + 1}. ${f.title}\n   Now: "${f.excerpt}"\n   My suggestion: ${f.ask}`),
    ...missing.map((p, i) => `${findings.length + i + 1}. ${p.title} (missing)\n   Could we add: "${p.clause}"`),
  ];
  return {
    subject: 'Contract: a few points before I sign',
    body: `Hello,\n\nThank you for sending the contract. I read it carefully and would like to settle ${lines.length === 1 ? 'one point' : `${lines.length} points`} before signing:\n\n${lines.join('\n\n')}\n\nAre these changes fine for you? I am happy to talk them through on a short call.\n\nBest regards,`,
  };
}

export const emailFor = ({ findings, protections }: Analysis, ids: string[], missing: string[]): Email =>
  emailTemplate(findings.filter((f) => ids.includes(f.id)), protections.filter((p) => missing.includes(p.id)));
