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

/** A small Word file can unpack to gigabytes and take the server down. Its own index says how big it gets. */
export function unpackedSize(zip: Buffer): number {
  let total = 0;
  for (let at = zip.indexOf('PK\x01\x02', 0, 'latin1'); at >= 0 && at + 46 <= zip.length; at = zip.indexOf('PK\x01\x02', at + 46, 'latin1')) total += zip.readUInt32LE(at + 24);
  return total;
}
export const isBomb = (file: Buffer, type: string) => type === DOCX && unpackedSize(file) > MAX_UNPACKED;
