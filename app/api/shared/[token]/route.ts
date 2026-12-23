import { NextRequest, NextResponse } from 'next/server';
import { analyze } from '@/lib/analyzer';
import { addComment, NewComment } from '@/lib/comments';
import { fail } from '@/lib/contracts';
import { connectDB } from '@/lib/mongodb';
import { getClientIP, rateLimit } from '@/lib/rateLimit';
import Contract from '@/models/Contract';

type Context = { params: Promise<{ token: string }> };

async function shared(token: string) {
  if (!/^[\w-]{24}$/.test(token)) return null;
  await connectDB();
  return Contract.findOne({ share: token });
}
const CLOSED = 'This link is closed. Ask the person who sent it for a new one.';

/** Read-only for guests: the text, the highlights and the comments. Never the owner's e-mail, rules or notes. */
export async function GET(_req: NextRequest, { params }: Context) {
  const contract = await shared((await params).token);
  if (!contract) return fail(CLOSED, 404);
  return NextResponse.json({ name: contract.fileName, text: contract.extractedText, comments: contract.comments, findings: analyze(contract.extractedText).findings });
}

export async function POST(req: NextRequest, { params }: Context) {
  const { token } = await params;
  if (!rateLimit(`shared:${token}:${getClientIP(req)}`, 30, 60 * 60_000).allowed) return fail('That is a lot of comments. Try again later.', 429);
  const contract = await shared(token);
  if (!contract) return fail(CLOSED, 404);
  const body = NewComment.safeParse(await req.json().catch(() => null));
  if (!body.success || !body.data.author) return fail('Write your name and a comment first.', 400);
  return NextResponse.json(await addComment(contract, body.data, body.data.author, true), { status: 201 });
}
