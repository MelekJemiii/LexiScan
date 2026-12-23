import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { analyze } from '@/lib/analyzer';
import { sealAll, unsealAll } from '@/lib/crypt';
import { fail, isOpen, linkKey, ownContract, SHARE_DAYS } from '@/lib/contracts';
import { hasAi } from '@/lib/llm';
import { brokenRules } from '@/lib/rules';
import { compareVersions } from '@/lib/versions';
import { STAGES } from '@/models/Contract';
import User from '@/models/User';

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Context) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  const text = contract.extractedText;
  const analysis = analyze(text);
  const user = await User.findById(contract.userId).select('rules name');
  const previous = contract.versions.at(-1);
  return NextResponse.json({
    contract: {
      id: contract.id, fileName: contract.fileName, createdAt: contract.createdAt, text, rewrites: contract.rewrites, accepted: unsealAll(contract.accepted),
      stage: contract.stage, dates: contract.dates, comments: contract.comments, share: isOpen(contract) ? contract.share : null, shareUntil: contract.shareUntil, opened: contract.opened, version: contract.versions.length + 1,
    },
    changes: previous ? compareVersions(previous.text, text) : null,
    broken: brokenRules(user?.rules ?? [], analysis, text),
    analysis,
    ai: hasAi(),
  });
}

const Patch = z.object({
  fileName: z.string().trim().min(1).max(160).optional(),
  stage: z.enum(STAGES).optional(),
  accepted: z.record(z.string().max(40), z.string().max(2000)).refine((v) => Object.keys(v).length <= 20).optional(),
  dates: z.array(z.object({ id: z.string().max(80), label: z.string().trim().min(1).max(80), date: z.iso.date() })).max(30).optional(),
  share: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, { params }: Context) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  const body = Patch.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('That change is not valid.', 400);
  const { share, accepted, ...rest } = body.data;
  contract.set(rest);
  if (accepted) contract.set('accepted', sealAll(accepted));
  // A new link each time: closing the old one really closes it.
  if (share !== undefined) {
    contract.share = share ? randomBytes(18).toString('base64url') : null;
    contract.shareKey = contract.share && linkKey(contract.share);
    contract.shareUntil = share ? new Date(Date.now() + SHARE_DAYS * 86_400_000) : null;
    contract.set('opened', { count: 0, last: null });
  }
  await contract.save();
  return NextResponse.json({ share: contract.share, shareUntil: contract.shareUntil, stage: contract.stage, dates: contract.dates });
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  await contract.deleteOne();
  return NextResponse.json({ deleted: true });
}
