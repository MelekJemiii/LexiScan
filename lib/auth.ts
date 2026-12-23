import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import User, { type IUser } from '@/models/User';
import { connectDB } from './mongodb';
import { DEVICE_COOKIE, SESSION_COOKIE, signDevice, signToken, verifyToken, type JWTPayload } from './token';

const WEEK = 60 * 60 * 24 * 7;

/** The signed-in person. Checks the account too, so that a closed session stops at once. */
export async function getAuthUser(): Promise<JWTPayload | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const payload = token ? verifyToken(token) : null;
  if (!payload) return null;
  await connectDB();
  const user = await User.findById(payload.userId).select('session').lean();
  return user && (user.session ?? 0) === (payload.session ?? 0) ? payload : null;
}

/** Signs the person in with a cookie that scripts on the page cannot read. */
export function startSession(response: NextResponse, user: IUser): NextResponse {
  const token = signToken({ userId: String(user._id), email: user.email, session: user.session ?? 0 }, WEEK);
  const rules = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
  response.cookies.set(SESSION_COOKIE, token, { ...rules, maxAge: WEEK });
  response.cookies.set(DEVICE_COOKIE, signDevice(user.email), { ...rules, maxAge: 180 * 86_400 });
  return response;
}

/** "Chrome on Windows", from the browser's own description. */
export function deviceOf(agent: string): string {
  const browser = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : 'Unknown browser';
  const system = /iPhone|iPad/.test(agent) ? 'iPhone or iPad' : /Android/.test(agent) ? 'Android' : /Windows/.test(agent) ? 'Windows' : /Mac OS X/.test(agent) ? 'Mac' : /Linux/.test(agent) ? 'Linux' : 'unknown system';
  return `${browser} on ${system}`;
}
