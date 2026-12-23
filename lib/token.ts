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

export const signToken = (payload: JWTPayload, seconds: number) => jwt.sign(payload, jwtSecret(), { expiresIn: seconds });
