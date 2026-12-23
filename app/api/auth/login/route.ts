import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { deviceOf, startSession } from '@/lib/auth';
import { fail } from '@/lib/contracts';
import { connectDB } from '@/lib/mongodb';
import { checkPassword } from '@/lib/passwords';
import { getClientIP, rateLimit } from '@/lib/rateLimit';
import { checkCode, fingerprint } from '@/lib/totp';
import { DEVICE_COOKIE, knowsDevice } from '@/lib/token';
import User from '@/models/User';

const Body = z.object({ email: z.string().trim().toLowerCase().min(3).max(200), password: z.string().min(1).max(200), code: z.string().trim().max(20).optional() });

export async function POST(req: NextRequest) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('Enter your e-mail and your password.', 400);
  const { email, password, code } = body.data;
  // A browser that has signed in before has its own limit, so that a stranger who guesses cannot lock the owner out.
  const known = knowsDevice(req.cookies.get(DEVICE_COOKIE)?.value, email);
  // By address and by account: many addresses guessing one password are stopped too.
  const free = (await rateLimit(`login:${getClientIP(req)}`, 20, 10 * 60_000)).allowed && (await rateLimit(`login:${known ? 'known:' : ''}${email}`, 10, 15 * 60_000)).allowed;
  if (!free) return fail('Too many attempts. Wait 15 minutes and try again.', 429);

  await connectDB();
  const user = await User.findOne({ email });
  // The same answer, after the same time, whether or not the account exists.
  if (!(await checkPassword(password, user?.password)) || !user) return fail('Wrong e-mail or password.', 401);

  if (user.twoStep.on) {
    if (!code) return NextResponse.json({ needsCode: true });
    const step = checkCode(user.twoStep.secret, code, user.twoStep.lastStep);
    const print = fingerprint(code);
    if (step) user.twoStep.lastStep = step;
    else if (user.twoStep.backup.includes(print)) user.twoStep.backup = user.twoStep.backup.filter((b) => b !== print);
    else return fail('This code is not right. Take the newest one from your app.', 401);
  }
  user.signIns = [{ at: new Date(), device: deviceOf(req.headers.get('user-agent') ?? '') }, ...user.signIns].slice(0, 10);
  await user.save();
  return startSession(NextResponse.json({ ok: true }), user);
}
