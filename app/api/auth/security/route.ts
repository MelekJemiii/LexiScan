import { NextRequest, NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { z } from 'zod';
import { getAuthUser, startSession } from '@/lib/auth';
import { fail } from '@/lib/contracts';
import { encrypts } from '@/lib/crypt';
import { checkPassword } from '@/lib/passwords';
import { rateLimit } from '@/lib/rateLimit';
import { checkCode, fingerprint, newBackupCodes, newSecret, otpLink } from '@/lib/totp';
import User from '@/models/User';

export async function GET() {
  const auth = await getAuthUser();
  if (!auth) return fail('Please sign in again.', 401);
  const user = await User.findById(auth.userId).select('twoStep signIns');
  return user ? NextResponse.json({ twoStep: user.twoStep.on, backupLeft: user.twoStep.backup.length, signIns: user.signIns, encrypted: encrypts() }) : fail('Please sign in again.', 401);
}

const Body = z.discriminatedUnion('do', [
  z.object({ do: z.literal('start'), password: z.string().max(200) }),
  z.object({ do: z.literal('confirm'), code: z.string().trim().max(10) }),
  z.object({ do: z.literal('stop'), password: z.string().max(200) }),
  z.object({ do: z.literal('signOutOthers') }),
]);

export async function POST(req: NextRequest) {
  const auth = await getAuthUser();
  if (!auth) return fail('Please sign in again.', 401);
  if (!(await rateLimit(`security:${auth.userId}`, 15, 15 * 60_000)).allowed) return fail('Too many attempts. Wait 15 minutes.', 429);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('That request is not valid.', 400);
  const user = await User.findById(auth.userId);
  if (!user) return fail('Please sign in again.', 401);
  const { data } = body;
  // Someone who finds an open computer must not be able to change how the account is protected.
  if ('password' in data && !(await checkPassword(data.password, user.password))) return fail('This password is not correct.', 403);

  switch (data.do) {
    case 'start': {
      if (user.twoStep.on) return fail('Two-step sign-in is already on.', 409);
      const secret = newSecret();
      user.set('twoStep', { on: false, secret, lastStep: 0, backup: [] });
      await user.save();
      return NextResponse.json({ secret, picture: await QRCode.toDataURL(otpLink(secret, user.email), { width: 232, margin: 1 }) });
    }
    case 'confirm': {
      const step = !user.twoStep.on && user.twoStep.secret ? checkCode(user.twoStep.secret, data.code) : null;
      if (!step) return fail('This code is not right. Take the newest one from your app.', 400);
      const codes = newBackupCodes();
      user.set('twoStep', { on: true, secret: user.twoStep.secret, lastStep: step, backup: codes.map(fingerprint) });
      await user.save();
      return NextResponse.json({ codes });
    }
    case 'stop':
      user.set('twoStep', { on: false, secret: '', lastStep: 0, backup: [] });
      await user.save();
      return NextResponse.json({ saved: true });
    case 'signOutOthers':
      user.session = (user.session ?? 0) + 1;
      await user.save();
      return startSession(NextResponse.json({ saved: true }), user);
  }
}
