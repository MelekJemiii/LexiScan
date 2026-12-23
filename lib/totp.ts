import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'crypto';

// Six-digit codes from an authenticator app (RFC 6238): a new one every 30 seconds.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function newSecret(): string {
  return Array.from(randomBytes(32), (b) => LETTERS[b % 32]).join('');
}

function toBytes(secret: string): Buffer {
  const bits = [...secret].map((c) => LETTERS.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}

export function codeAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', toBytes(secret)).update(counter).digest();
  const at = mac[19] & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** The step of a right code, or null. Allows a clock that is 30 seconds off, and never the same code twice. */
export function checkCode(secret: string, code: string, lastStep = 0, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30_000);
  for (const step of [current, current - 1, current + 1]) {
    if (step > lastStep && timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code))) return step;
  }
  return null;
}

export const otpLink = (secret: string, email: string) => `otpauth://totp/LexiScan:${encodeURIComponent(email)}?secret=${secret}&issuer=LexiScan`;

/** Eight codes for the day the phone is lost. Only their fingerprints are kept. */
export const newBackupCodes = () => Array.from({ length: 8 }, () => Array.from({ length: 10 }, () => LETTERS[randomInt(32)]).join('').replace(/^(.{5})/, '$1-'));
export const fingerprint = (code: string) => createHash('sha256').update(code.toUpperCase().replace(/[^A-Z2-7]/g, '')).digest('hex');
