import { createHash } from 'crypto';
import bcrypt from 'bcryptjs';

/** The passwords that attackers try first. Only those with 8 characters or more: shorter ones are refused anyway. */
const COMMON = new Set(
  '12345678 123456789 1234567890 11111111 00000000 87654321 88888888 12341234 11223344 password password1 password12 password123 passw0rd p@ssw0rd p@ssword motdepasse azertyuiop azerty123 azerty1234 qwertyuiop qwerty123 qwerty1234 1q2w3e4r 1qaz2wsx q1w2e3r4 iloveyou sunshine princess football baseball superman batman123 dragon123 monkey123 letmein1 letmein123 welcome1 welcome123 trustno1 starwars whatever computer internet samsung1 michelle jennifer jordan23 abcd1234 abc12345 abcdefgh admin123 administrator changeme changeme123 bonjour1 bonjour123 marseille doudou123 soleil123 loulou123 tunisie1 tunisie123 test1234 testtest secret123 master123 asdfghjkl zxcvbnm1 aaaaaaaa 1234qwer qazwsxedc'.split(' ')
);

/** What is wrong with a new password, or null. Length matters more than symbols (NIST SP 800-63B). */
export function weakness(password: string, email = '', name = ''): string | null {
  const plain = password.toLowerCase();
  if (password.length < 8) return 'Use at least 8 characters.';
  if (Buffer.byteLength(password) > 72) return 'Use at most 72 characters.'; // bcrypt ignores the rest
  if (COMMON.has(plain) || new Set(plain).size < 4) return 'This password is one of the first that attackers try. Choose another one.';
  const own = [email.split('@')[0], ...name.split(/\s+/)].map((s) => s.toLowerCase()).filter((s) => s.length >= 4);
  if (own.some((s) => plain.includes(s) && plain.length - s.length < 6)) return 'Do not build your password from your name or e-mail.';
  return null;
}

/**
 * Has this password been published in a data leak? Asks haveibeenpwned.com with the first 5 of the 40 characters of its fingerprint,
 * and compares the rest here, so the service cannot know the password. If it does not answer, the password is accepted.
 */
export async function leaked(password: string): Promise<boolean> {
  const print = createHash('sha1').update(password).digest('hex').toUpperCase();
  try {
    const res = await fetch(`${process.env.LEAK_CHECK_URL || 'https://api.pwnedpasswords.com/range/'}${print.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(2500) });
    return res.ok && (await res.text()).split(/\r?\n/).some((line) => line.startsWith(`${print.slice(5)}:`) && !line.endsWith(':0'));
  } catch {
    return false;
  }
}
/** Both checks on a new password: what is wrong with it, or null. */
export const refusal = async (password: string, email = '', name = ''): Promise<string | null> =>
  weakness(password, email, name) ?? ((await leaked(password)) ? 'This password was published in a data leak. Choose another one.' : null);

export const hashPassword = (password: string) => bcrypt.hash(password, 12);

// Compared when there is no such account, so that the answer takes as long as for a real one.
const NOBODY = bcrypt.hash('nobody has this password', 12);
export const checkPassword = async (password: string, hash?: string) => {
  const right = await bcrypt.compare(password, hash ?? (await NOBODY));
  return Boolean(hash) && right;
};
