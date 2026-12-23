import jwt from 'jsonwebtoken';

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters');
  return secret;
}

export interface JWTPayload {
  userId: string;
  email: string;
  /** Must match the account. Changing the password raises it, which signs out every other device. */
  session: number;
}

export function verifyToken(token: string): JWTPayload | null {
  const secret = jwtSecret(); // outside the try: a missing secret is a setup error, not a bad token
  try {
    return jwt.verify(token, secret, { algorithms: ['HS256'] }) as JWTPayload;
  } catch {
    return null;
  }
}

/** With this prefix, browsers refuse the cookie from any other site, even from a neighbour on the same domain. It needs https. */
export const SESSION_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-session' : 'session';
export const DEVICE_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-device' : 'device';

const HALF_YEAR = 180 * 86_400;
/** Says that this browser has signed in to this account before. It opens nothing by itself. */
export const signDevice = (email: string) => jwt.sign({ device: email }, jwtSecret(), { expiresIn: HALF_YEAR });
export function knowsDevice(token: string | undefined, email: string): boolean {
  if (!token) return false;
  try {
    return (jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] }) as { device?: string }).device === email;
  } catch {
    return false;
  }
}

export const signToken = (payload: JWTPayload, seconds: number) => jwt.sign(payload, jwtSecret(), { expiresIn: seconds });
