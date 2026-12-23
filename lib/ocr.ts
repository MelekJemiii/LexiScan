import { createWorker } from 'tesseract.js';

const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export async function extractTextFromImage(buffer: Buffer): Promise<string> {
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(buffer);
    return data.text.trim();
  } finally {
    await worker.terminate();
  }
}

const MIN_TEXT_LENGTH = 50;
const MAX_OCR_PAGES = 10;

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const { text } = await parser.getText({ pageJoiner: '' });
    if (text.trim().length >= MIN_TEXT_LENGTH) return text.trim();

    // Scanned PDF: there is no text layer, so render the pages and OCR the images.
    const { pages } = await parser.getScreenshot({ first: MAX_OCR_PAGES, scale: 2 });
    const texts: string[] = [];
    for (const page of pages) texts.push(await extractTextFromImage(Buffer.from(page.data)));
    return texts.join('\n\n').trim();
  } finally {
    await parser.destroy();
  }
}

export async function extractText(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType === 'application/pdf') return extractTextFromPDF(buffer);
  if (mimeType.startsWith('image/')) return extractTextFromImage(buffer);

  if (mimeType === WORD) {
    const mammoth = await import('mammoth');
    return (await mammoth.extractRawText({ buffer })).value.trim();
  }
  throw new Error(`Unsupported file type: ${mimeType}`);
}

/** A PDF breaks lines at the edge of the page. Join a sentence that goes on, or clauses are cut in two. */
export const joinLines = (text: string) => text.replace(/\r/g, '').replace(/([^.;:!?\s])[ \t]*\n\s*(?=\p{Ll})/gu, '$1 ');

export function validateFileType(mimeType: string): boolean {
  const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp', WORD];
  return allowed.includes(mimeType);
}
