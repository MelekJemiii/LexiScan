import { NextRequest, NextResponse } from 'next/server';
import { analyze } from '@/lib/analyzer';
import { ownContract } from '@/lib/contracts';
import { hasAi } from '@/lib/llm';

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Context) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  return NextResponse.json({
    contract: { id: contract.id, fileName: contract.fileName, createdAt: contract.createdAt, text: contract.extractedText, rewrites: contract.rewrites },
    analysis: analyze(contract.extractedText),
    ai: hasAi(),
  });
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  await contract.deleteOne();
  return NextResponse.json({ deleted: true });
}
