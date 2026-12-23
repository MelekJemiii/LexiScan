import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'crypto';

// Texts are encrypted before they reach the database (AES-256-GCM), so that a stolen copy of the database cannot be read.
const MARK = 'enc1:';
const keys = new Map<string, Buffer>();

function keyFrom(secret: string | undefined): Buffer | null {
  if (!secret) return null;
  if (secret.length < 32) throw new Error('ENCRYPTION_KEY must have at least 32 characters');
  let key = keys.get(secret);
  if (!key) keys.set(secret, (key = Buffer.from(hkdfSync('sha256', secret, 'lexiscan', 'contract texts', 32))));
  return key;
}
const key = () => keyFrom(process.env.ENCRYPTION_KEY);
/** Set this to the old key when you change ENCRYPTION_KEY: old texts stay readable, and get the new key when they are saved again. */
const oldKey = () => keyFrom(process.env.ENCRYPTION_KEY_OLD);
export const encrypts = () => key() !== null;

export function seal(text: string): string {
  const k = key();
  if (!k || typeof text !== 'string' || !text || isSealed(text)) return text;
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', k, iv);
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return MARK + Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

function read(text: string, k: Buffer): string | null {
  try {
    const all = Buffer.from(text.slice(MARK.length), 'base64');
    const cipher = createDecipheriv('aes-256-gcm', k, all.subarray(0, 12), { authTagLength: 16 });
    cipher.setAuthTag(all.subarray(12, 28));
    return Buffer.concat([cipher.update(all.subarray(28)), cipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
/** Sealed by us: a text that only looks like it is encrypted like any other. */
function isSealed(text: string): boolean {
  const k = key();
  return Boolean(k && text.startsWith(MARK) && read(text, k) !== null);
}

/** Texts saved before encryption was turned on are returned as they are. */
export function unseal(text: string): string {
  if (typeof text !== 'string' || !text.startsWith(MARK)) return text;
  const k = key();
  if (!k) throw new Error('This text is encrypted. Set ENCRYPTION_KEY to the key it was saved with.');
  const old = oldKey();
  return read(text, k) ?? (old && read(text, old)) ?? text;
}

const each = (list: Iterable<[string, string]>, change: (text: string) => string) => Object.fromEntries([...list].map(([k, v]) => [k, change(v)]));
export const sealAll = (texts: Record<string, string>) => each(Object.entries(texts), seal);
export const unsealAll = (texts?: Map<string, string>) => each(texts ?? [], unseal);
