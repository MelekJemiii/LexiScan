import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { analyze } from '@/lib/analyzer';
import { adjustClause, answerQuestion, rewriteClauses, writeEmail } from '@/lib/assistant';
import { TONES, wishesFor } from '@/lib/offline';
import { fail, ownContract } from '@/lib/contracts';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const maxDuration = 60;

const Body = z.discriminatedUnion('task', [
  z.object({ task: z.literal('rewrite') }),
  z.object({ task: z.literal('ask'), question: z.string().trim().min(3).max(400) }),
  z.object({ task: z.literal('email'), findings: z.array(z.string()).max(20), missing: z.array(z.string()).max(10), tone: z.enum(TONES).default('friendly'), wording: z.record(z.string().max(40), z.string().max(2000)).default({}) }),
  z.object({ task: z.literal('adjust'), clause: z.string().max(40), current: z.string().min(10).max(2000), strength: z.enum(['softer', 'stricter']) }),
]);

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  if (!(await rateLimit(`assistant:${contract.userId}`, 40, 60 * 60_000)).allowed) return fail('You have reached the limit for this hour. Try again later.', 429);

  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('That request is not valid.', 400);
  const text = contract.extractedText;

  switch (body.data.task) {
    case 'ask':
      return NextResponse.json(await answerQuestion(text, body.data.question));
    case 'rewrite': {
      const rewrites = await rewriteClauses(analyze(text).findings);
      if (!rewrites) return fail('The AI did not answer. Try again in a moment.', 502);
      contract.rewrites = rewrites;
      await contract.save();
      return NextResponse.json({ rewrites });
    }
    case 'adjust': {
      const { clause, current, strength } = body.data;
      const finding = analyze(text).findings.find((f) => f.id === clause);
      const wording = finding && (await adjustClause(finding, current, strength));
      return wording ? NextResponse.json({ wording }) : fail('The AI did not find another wording. Try again in a moment.', 502);
    }
    case 'email': {
      const { findings, missing, tone, wording } = body.data;
      return NextResponse.json(await writeEmail(wishesFor(analyze(text), findings, missing, wording), tone));
    }
  }
}
