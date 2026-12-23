import { afterEach, describe, expect, it, vi } from 'vitest';
import { seal, sealAll, unseal, unsealAll } from '../lib/crypt';
import { deflateRawSync } from 'zlib';
import { analyze } from '../lib/analyzer';
import { suggestDates } from '../lib/dates';
import { typeOf, tooBig } from '../lib/files';
import { knowsDevice, signDevice, signToken, verifyToken } from '../lib/token';
import { compareVersions } from '../lib/versions';
import { contentPolicy, fromElsewhere } from '../lib/headers';
import { refusal, weakness } from '../lib/passwords';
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
  /** A zip with one file, whose index says what we want it to say. */
  const zip = (content: Buffer, says: number) => {
    const data = deflateRawSync(content);
    const head = Buffer.alloc(30);
    head.write('PK\x03\x04', 0, 'latin1');
    const entry = Buffer.alloc(46);
    entry.write('PK\x01\x02', 0, 'latin1');
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(says, 24);
    return Buffer.concat([head, data, entry]);
  };
  it('sees a zip bomb, also when it lies about its size', () => {
    expect(tooBig(zip(Buffer.from('hello'), 5))).toBe(false);
    expect(tooBig(zip(Buffer.alloc(3_000_000), 3_000_000), 1_000_000)).toBe(true);
    expect(tooBig(zip(Buffer.alloc(3_000_000), 5), 1_000_000)).toBe(true);
  });
  it.each(['1', '1 ', '$1,', ' \n', 'between a and ', '(', '. ', 'days notice '])('a file full of %j does not keep the server busy', (bit) => {
    const text = bit.repeat(150_000 / bit.length);
    const started = performance.now();
    analyze(text);
    suggestDates(text);
    compareVersions(text, `${text} x`);
    expect(performance.now() - started).toBeLessThan(4000); // it took minutes before
  });
});

describe('changing the key', () => {
  it('keeps old texts readable', () => {
    vi.stubEnv('ENCRYPTION_KEY', 'a'.repeat(40));
    const old = seal('the old text');
    vi.stubEnv('ENCRYPTION_KEY', 'b'.repeat(40));
    expect(unseal(old)).toBe(old);
    vi.stubEnv('ENCRYPTION_KEY_OLD', 'a'.repeat(40));
    expect(unseal(old)).toBe('the old text');
  });
  it('covers a list of texts', () => {
    vi.stubEnv('ENCRYPTION_KEY', 'a'.repeat(40));
    const hidden = sealAll({ ip: 'my wording' });
    expect(hidden.ip).not.toContain('wording');
    expect(unsealAll(new Map(Object.entries(hidden)))).toEqual({ ip: 'my wording' });
  });
});

describe('known devices', () => {
  it('are known for one account only, and do not sign anyone in', () => {
    vi.stubEnv('JWT_SECRET', 's'.repeat(40));
    const device = signDevice('a@b.co');
    expect(knowsDevice(device, 'a@b.co')).toBe(true);
    expect(knowsDevice(device, 'c@d.co')).toBe(false);
    expect(knowsDevice('nonsense', 'a@b.co')).toBe(false);
    expect(verifyToken(device)?.userId).toBeUndefined();
    expect(knowsDevice(signToken({ userId: '1', email: 'a@b.co', session: 0 }, 60), 'a@b.co')).toBe(false);
  });
});

describe('leaked passwords', () => {
  // The fingerprint of "correct horse battery" starts with these five characters. The service only sees those.
  it('are refused, and only five characters of the fingerprint leave', async () => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => (asked.push(url), new Response(`0018A45C4D1DEF81644B54AB7F969B88D65:0\r\n${asked.length ? tail : ''}:42`)));
    const tail = (await import('crypto')).createHash('sha1').update('correct horse battery').digest('hex').toUpperCase().slice(5);
    expect(await refusal('correct horse battery')).toMatch(/data leak/);
    expect(await refusal('another long phrase')).toBeNull();
    expect(asked[0]).toMatch(/\/range\/[0-9A-F]{5}$/);
    vi.unstubAllGlobals();
  });
  it('do not block anyone when the service is down', async () => {
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('down')));
    expect(await refusal('correct horse battery')).toBeNull();
    vi.unstubAllGlobals();
  });
});
