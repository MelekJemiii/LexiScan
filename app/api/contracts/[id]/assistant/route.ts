import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { analyze } from '@/lib/analyzer';
import { answerQuestion, rewriteClauses, writeEmail } from '@/lib/assistant';
import { fail, ownContract } from '@/lib/contracts';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const maxDuration = 60;

const Body = z.discriminatedUnion('task', [
  z.object({ task: z.literal('rewrite') }),
  z.object({ task: z.literal('ask'), question: z.string().trim().min(3).max(400) }),
  z.object({ task: z.literal('email'), findings: z.array(z.string()).max(20), missing: z.array(z.string()).max(10) }),
]);

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  if (!rateLimit(`assistant:${contract.userId}`, 40, 60 * 60_000).allowed) return fail('You have reached the limit for this hour. Try again later.', 429);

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
    case 'email': {
      const { findings, missing } = body.data;
      const { findings: all, protections } = analyze(text);
      return NextResponse.json(await writeEmail(all.filter((f) => findings.includes(f.id)), protections.filter((p) => !p.present && missing.includes(p.id))));
    }
  }
}
