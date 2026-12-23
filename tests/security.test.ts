import { afterEach, describe, expect, it, vi } from 'vitest';
import { seal, unseal } from '../lib/crypt';
import { isBomb, typeOf, unpackedSize } from '../lib/files';
import { contentPolicy, fromElsewhere } from '../lib/headers';
import { weakness } from '../lib/passwords';
import { checkCode, codeAt, fingerprint, newBackupCodes } from '../lib/totp';

afterEach(() => vi.unstubAllEnvs());

describe('encryption', () => {
  it('hides the text, and never the same way twice', () => {
    vi.stubEnv('ENCRYPTION_KEY', 'k'.repeat(40));
    const [a, b] = [seal('The Client pays 4,000 EUR'), seal('The Client pays 4,000 EUR')];
    expect(a).not.toBe(b);
    expect(a).not.toContain('Client');
    expect(unseal(a)).toBe('The Client pays 4,000 EUR');
    expect(seal(a)).toBe(a); // never twice
  });
  it('reads texts from before, and texts that only look encrypted', () => {
    vi.stubEnv('ENCRYPTION_KEY', 'k'.repeat(40));
    expect(unseal('An old contract')).toBe('An old contract');
    expect(unseal(seal('enc1:not really'))).toBe('enc1:not really');
  });
  it('refuses to guess without the key', () => {
    vi.stubEnv('ENCRYPTION_KEY', 'k'.repeat(40));
    const text = seal('secret');
    vi.stubEnv('ENCRYPTION_KEY', '');
    expect(() => unseal(text)).toThrow(/ENCRYPTION_KEY/);
  });
});

describe('two-step codes', () => {
  // The secret "12345678901234567890" and its codes come from RFC 6238, appendix B.
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  it('matches the standard', () => expect([59, 1111111109, 2000000000].map((s) => codeAt(secret, Math.floor(s / 30)))).toEqual(['287082', '081804', '279037']));
  it('accepts a code once', () => {
    const now = 59_000;
    const step = checkCode(secret, '287082', 0, now)!;
    expect(step).toBe(1);
    expect(checkCode(secret, '287082', step, now)).toBeNull();
    expect(checkCode(secret, '000000', 0, now)).toBeNull();
  });
  it('makes eight different backup codes', () => {
    const codes = newBackupCodes();
    expect(new Set(codes.map(fingerprint)).size).toBe(8);
    expect(fingerprint(codes[0].toLowerCase().replace('-', ' '))).toBe(fingerprint(codes[0]));
  });
});

describe('passwords', () => {
  it.each(['short', 'password123', 'aaaaaaaaaa', 'Azerty123', 'alexsample1'])('refuses %s', (p) => expect(weakness(p, 'alexsample@example.com', 'Alex')).toBeTruthy());
  it('accepts a long one without symbols', () => expect(weakness('correct horse battery', 'a@b.co', 'Alex')).toBeNull());
});

describe('requests from other sites', () => {
  const req = (method: string, headers: Record<string, string>) => new Request('https://lexi.test/api/contracts', { method, headers });
  it('are refused when they change something', () => {
    expect(fromElsewhere(req('POST', { 'sec-fetch-site': 'cross-site' }))).toBe(true);
    expect(fromElsewhere(req('DELETE', { origin: 'https://evil.test', host: 'lexi.test' }))).toBe(true);
    expect(fromElsewhere(req('PATCH', { origin: 'null', host: 'lexi.test' }))).toBe(true);
  });
  it('ours are fine', () => {
    expect(fromElsewhere(req('POST', { 'sec-fetch-site': 'same-origin' }))).toBe(false);
    expect(fromElsewhere(req('POST', { origin: 'https://lexi.test', host: 'lexi.test' }))).toBe(false);
  });
  it('scripts need the number of the page', () => expect(contentPolicy('abc')).toMatch(/script-src 'self' 'nonce-abc' 'strict-dynamic';/));
});

describe('files', () => {
  it('looks at the content, not at the name', () => {
    expect(typeOf(Buffer.from('%PDF-1.7 ...'))).toBe('application/pdf');
    expect(typeOf(Buffer.from('<html><script>'))).toBeNull();
    expect(typeOf(Buffer.from('PK\x03\x04 other zip', 'latin1'))).toBeNull();
  });
  it('sees a zip bomb before opening it', () => {
    const entry = Buffer.alloc(46);
    entry.write('PK\x01\x02', 0, 'latin1');
    entry.writeUInt32LE(900_000_000, 24);
    expect(unpackedSize(Buffer.concat([Buffer.alloc(30), entry]))).toBe(900_000_000);
    expect(isBomb(Buffer.concat([Buffer.alloc(30), entry]), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe(true);
  });
});
