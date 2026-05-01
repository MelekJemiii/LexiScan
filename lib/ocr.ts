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

export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    // Dynamic import to avoid edge runtime issues
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pdfParse = ((await import('pdf-parse')) as any).default ?? (await import('pdf-parse'));
    const data = await pdfParse(buffer);
    return data.text.trim();
  } catch (error) {
    console.error('PDF parse error, falling back to OCR:', error);
    // Fallback to OCR for scanned PDFs
    return extractTextFromImage(buffer);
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