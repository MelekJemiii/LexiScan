import { NextRequest, NextResponse } from 'next/server';
import { addComment, NewComment } from '@/lib/comments';
import { fail, ownContract } from '@/lib/contracts';
import User from '@/models/User';

type Context = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Context) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  const body = NewComment.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('Write a comment first, up to 1,000 characters.', 400);
  const user = await User.findById(contract.userId).select('name');
  return NextResponse.json(await addComment(contract, body.data, user?.name ?? 'Me', false), { status: 201 });
}

export async function DELETE(req: NextRequest, { params }: Context) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  await contract.updateOne({ $pull: { comments: { id: String(req.nextUrl.searchParams.get('comment')) } } });
  return NextResponse.json({ deleted: true });
}
