import { NextRequest, NextResponse } from 'next/server';
import { analyze } from '@/lib/analyzer';
import { ownContract } from '@/lib/contracts';
import { generateReport } from '@/lib/report';

export const runtime = 'nodejs';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  const pdf = generateReport({ fileName: contract.fileName, analysis: analyze(contract.extractedText), rewrites: contract.rewrites });
  const name = contract.fileName.replace(/\.\w+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-');
  return new NextResponse(new Uint8Array(pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="lexiscan-${name}.pdf"` },
  });
}
