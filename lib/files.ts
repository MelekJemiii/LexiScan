import { inflateRawSync } from 'node:zlib';

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_UNPACKED = 80 * 1024 * 1024;

/** The real type of a file, from its first bytes. The name and type that a browser sends can be anything. */
export function typeOf(file: Buffer): string | null {
  const start = file.subarray(0, 12).toString('latin1');
  if (start.startsWith('%PDF-')) return 'application/pdf';
  if (start.startsWith('\x89PNG')) return 'image/png';
  if (start.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (start.startsWith('RIFF') && start.endsWith('WEBP')) return 'image/webp';
  if (start.startsWith('PK\x03\x04') && file.includes('word/document.xml')) return DOCX;
  return null;
}

/** Does this Word file unpack to more than `max` bytes? What the file says about its own size can be a lie, so this unpacks it, and stops at the limit. */
export function tooBig(zip: Buffer, max = MAX_UNPACKED): boolean {
  let left = max;
  for (let at = zip.indexOf('PK\x01\x02', 0, 'latin1'); at >= 0 && at + 46 <= zip.length; at = zip.indexOf('PK\x01\x02', at + 46, 'latin1')) {
    const packed = zip.readUInt32LE(at + 20);
    const local = zip.readUInt32LE(at + 42);
    if (local + 30 > zip.length) return true; // damaged on purpose, or by accident
    const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    if (zip.readUInt16LE(at + 10) === 0) left -= packed;
    else
      try {
        left -= inflateRawSync(zip.subarray(from, from + packed), { maxOutputLength: Math.max(1, left) }).length;
      } catch {
        return true;
      }
    if (left <= 0) return true;
  }
  return false;
}
export const isBomb = (file: Buffer, type: string) => type === DOCX && tooBig(file);
