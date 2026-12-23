import { createWorker } from 'tesseract.js';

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
  const isImage = mimeType.startsWith('image/');
  const isPDF = mimeType === 'application/pdf';

  if (isPDF) {
    return extractTextFromPDF(buffer);
  } else if (isImage) {
    return extractTextFromImage(buffer);
  }

  throw new Error(`Unsupported file type: ${mimeType}`);
}

export function validateFileType(mimeType: string): boolean {
  const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  return allowed.includes(mimeType);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
