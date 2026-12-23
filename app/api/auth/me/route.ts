import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { fail } from '@/lib/contracts';
import { connectDB } from '@/lib/mongodb';
import { checkPassword } from '@/lib/passwords';
import { rateLimit } from '@/lib/rateLimit';
import Contract from '@/models/Contract';
import User from '@/models/User';
import { DEVICE_COOKIE, SESSION_COOKIE } from '@/lib/token';

export async function GET() {
  const auth = await getAuthUser();
  if (!auth) return fail('Please sign in again.', 401);
  await connectDB();
  const user = await User.findById(auth.userId).select('name email');
  return user ? NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } }) : fail('User not found', 404);
}

/** Deletes the account and every contract in it, after the password is checked. */
export async function DELETE(req: NextRequest) {
  const auth = await getAuthUser();
  if (!auth) return fail('Please sign in again.', 401);
  if (!(await rateLimit(`delete:${auth.userId}`, 5, 15 * 60_000)).allowed) return fail('Too many attempts. Wait 15 minutes.', 429);
  const { password } = await req.json().catch(() => ({}));
  await connectDB();
  const user = await User.findById(auth.userId);
  if (!user || typeof password !== 'string' || !(await checkPassword(password, user.password))) return fail('This password is not correct.', 403);
  await Contract.deleteMany({ userId: user._id });
  await user.deleteOne();
  const res = NextResponse.json({ deleted: true });
  for (const name of [SESSION_COOKIE, DEVICE_COOKIE]) res.cookies.set(name, '', { path: '/', maxAge: 0, httpOnly: true, secure: process.env.NODE_ENV === 'production' });
  return res;
}
