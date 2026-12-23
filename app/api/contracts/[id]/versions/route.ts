import { NextRequest, NextResponse } from 'next/server';
import { digest, fail, ownContract, readUpload } from '@/lib/contracts';
import { rateLimit } from '@/lib/rateLimit';

export const runtime = 'nodejs';
export const maxDuration = 60;
const MAX_VERSIONS = 12;

/** The other side sent a new version: keep the old text, and read the new one. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const contract = await ownContract((await params).id);
  if (contract instanceof NextResponse) return contract;
  if (!(await rateLimit(`upload:${contract.userId}`, 20, 60 * 60_000)).allowed) return fail('You can add 20 files an hour. Try again later.', 429);
  const upload = await readUpload((await req.formData().catch(() => new FormData())).get('file'));
  if (upload instanceof NextResponse) return upload;
  if (upload.text === contract.extractedText) return fail('This is the same text as the current version.', 409);

  contract.versions = [...contract.versions, { fileName: contract.fileName, text: contract.extractedText, at: contract.updatedAt }].slice(-MAX_VERSIONS);
  contract.set({ ...digest(upload.text), rewrites: [], accepted: {}, stage: contract.stage === 'check' ? 'negotiating' : contract.stage });
  await contract.save();
  return NextResponse.json({ version: contract.versions.length + 1 }, { status: 201 });
}
