import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { answerAcross } from '@/lib/assistant';
import { getAuthUser } from '@/lib/auth';
import { fail } from '@/lib/contracts';
import { connectDB } from '@/lib/mongodb';
import { rateLimit } from '@/lib/rateLimit';
import Contract from '@/models/Contract';

export const maxDuration = 60;
const Body = z.object({ question: z.string().trim().min(3).max(400) });

export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return fail('Please sign in again.', 401);
  if (!(await rateLimit(`ask:${user.userId}`, 40, 60 * 60_000)).allowed) return fail('You have reached the limit for this hour. Try again later.', 429);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('Ask a question of 3 to 400 characters.', 400);
  await connectDB();
  const contracts = await Contract.find({ userId: user.userId }).select('fileName extractedText').limit(200);
  return NextResponse.json(await answerAcross(contracts.map((c) => ({ id: c.id, name: c.fileName, text: c.extractedText })), body.data.question));
}
