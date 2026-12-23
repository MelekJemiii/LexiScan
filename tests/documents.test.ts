import { describe, expect, it } from 'vitest';
import { jsPDF } from 'jspdf';
import { analyze } from '../lib/analyzer';
import { SAMPLE_CONTRACT } from '../lib/sample';
import { extractText, joinLines } from '../lib/ocr';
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

it('joins a sentence that a PDF cut at the edge of the page', () => {
  expect(joinLines('It renews unless\neither party writes.\n3. Next clause\n\nNew part')).toBe('It renews unless either party writes.\n3. Next clause\n\nNew part');
});

it('puts every clause and every suggestion in the report', async () => {
  const rewrites = [{ id: 'indemnity', explanation: 'You pay for their claims.', rewrite: 'Liability is capped at the fees paid.' }];
  const text = await extractText(generateReport({ fileName: 'contrat (final).pdf', analysis: analyze(SAMPLE_CONTRACT), rewrites }), 'application/pdf');
  for (const part of ['contrat (final).pdf', 'Northwind Example Ltd', 'Liability is capped at the fees paid.', 'You cannot work with competitors', 'Limit on liability', 'Which law applies']) expect(text.replace(/\s+/g, ' ')).toContain(part);
});
