import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { analyze } from '@/lib/analyzer';
import { getAuthUser } from '@/lib/auth';
import { fail } from '@/lib/contracts';
import { connectDB } from '@/lib/mongodb';
import { HOUSE_RULES } from '@/lib/rules';
import Contract from '@/models/Contract';
import User from '@/models/User';

/** Every rule, whether it is on, and the contracts that break it. */
export async function GET() {
  const auth = await getAuthUser();
  if (!auth) return fail('Please sign in again.', 401);
  await connectDB();
  const [user, contracts] = await Promise.all([User.findById(auth.userId).select('rules'), Contract.find({ userId: auth.userId }).select('fileName extractedText').limit(200)]);
  if (!user) return fail('Please sign in again.', 401);
  const read = contracts.map((c) => ({ id: c.id, name: c.fileName, text: c.extractedText, analysis: analyze(c.extractedText) }));
  return NextResponse.json({
    total: read.length,
    rules: HOUSE_RULES.map(({ id, title, hint, check }) => ({ id, title, hint, on: user.rules.includes(id), broken: read.filter((c) => check(c.analysis, c.text)).map((c) => ({ id: c.id, name: c.name })) })),
  });
}

const Body = z.object({ rules: z.array(z.enum(HOUSE_RULES.map((r) => r.id) as [string, ...string[]])).max(HOUSE_RULES.length) });

export async function PUT(req: NextRequest) {
  const auth = await getAuthUser();
  if (!auth) return fail('Please sign in again.', 401);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('That rule does not exist.', 400);
  await connectDB();
  await User.updateOne({ _id: auth.userId }, { rules: [...new Set(body.data.rules)] });
  return NextResponse.json({ saved: true });
}
