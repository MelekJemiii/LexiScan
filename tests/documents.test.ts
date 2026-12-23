import { describe, expect, it } from 'vitest';
import { jsPDF } from 'jspdf';
import { extractText } from '../lib/ocr';
import { generateReport } from '../lib/report';

describe('extractText', () => {
  it('reads the text layer of a PDF', async () => {
    // Regression: pdf-parse 2 has no default export, so every PDF failed.
    const doc = new jsPDF();
    doc.text('The Contractor shall indemnify the Client against all claims.', 10, 20);
    const text = await extractText(Buffer.from(doc.output('arraybuffer')), 'application/pdf');
    expect(text).toContain('indemnify the Client');
  });

  it('rejects other file types', async () => {
    await expect(extractText(Buffer.from('x'), 'text/html')).rejects.toThrow('Unsupported');
  });
});

describe('generateReport', () => {
  const risks = Array.from({ length: 40 }, (_, i) => `Risk number ${i + 1} \u2014 a clause`);
  const report = generateReport({
    fileName: 'lease (final).pdf',
    createdAt: new Date('2026-01-02'),
    analysisResult: { summary: 'A summary.', score: 'High', risks, suggestions: ['Ask a lawyer.'], evidence: [{ risk: risks[0], excerpt: 'The exact sentence.' }], analyzedAt: new Date('2026-01-03') },
  });

  it('keeps every risk, over several pages', async () => {
    const text = await extractText(report, 'application/pdf');
    for (const part of ['lease (final).pdf', 'Risk number 1 - a clause', 'The exact sentence.', 'Risk number 40', 'Ask a lawyer.']) expect(text).toContain(part);
  });
});
