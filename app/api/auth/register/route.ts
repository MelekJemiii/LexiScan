import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { deviceOf, startSession } from '@/lib/auth';
import { fail } from '@/lib/contracts';
import { connectDB } from '@/lib/mongodb';
import { hashPassword, refusal } from '@/lib/passwords';
import { getClientIP, rateLimit } from '@/lib/rateLimit';
import User from '@/models/User';

const Body = z.object({ name: z.string().trim().min(1, 'Enter your name.').max(60, 'Use a shorter name.'), email: z.email('Enter a valid e-mail.').max(200).toLowerCase(), password: z.string().max(200) });

export async function POST(req: NextRequest) {
  if (!(await rateLimit(`register:${getClientIP(req)}`, 5, 10 * 60_000)).allowed) return fail('Too many new accounts from here. Wait 10 minutes.', 429);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(body.error.issues[0].message, 400);
  const { name, email, password } = body.data;
  const weak = await refusal(password, email, name);
  if (weak) return fail(weak, 400);

  await connectDB();
  if (await User.exists({ email })) return fail('This e-mail already has an account. Sign in instead.', 409);
  const user = await User.create({ name, email, password: await hashPassword(password), signIns: [{ at: new Date(), device: deviceOf(req.headers.get('user-agent') ?? '') }] });
  return startSession(NextResponse.json({ ok: true }, { status: 201 }), user);
}
