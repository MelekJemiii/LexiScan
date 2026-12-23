import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { digest, fail, isOpen, MAX_TEXT, readUpload } from '@/lib/contracts';
import { connectDB } from '@/lib/mongodb';
import { rateLimit } from '@/lib/rateLimit';
import Contract from '@/models/Contract';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET() {
  const user = await getAuthUser();
  if (!user) return fail('Please sign in again.', 401);
  await connectDB();
  const contracts = await Contract.find({ userId: user.userId }).select('fileName score findingCount map stage party dates share shareUntil createdAt updatedAt versions.at comments.guest').sort({ updatedAt: -1 }).limit(200);
  return NextResponse.json({
    contracts: contracts.map((c) => ({
      id: c.id, name: c.fileName, score: c.score, count: c.findingCount, map: c.map, stage: c.stage, party: c.party, dates: c.dates, shared: isOpen(c),
      version: c.versions.length + 1, comments: c.comments.length, createdAt: c.createdAt, updatedAt: c.updatedAt,
    })),
  });
}

/** Save a new contract, from a file or from a template's text. */
export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return fail('Please sign in again.', 401);
  if (!(await rateLimit(`upload:${user.userId}`, 20, 60 * 60_000)).allowed) return fail('You can add 20 contracts an hour. Try again later.', 429);

  const form = await req.formData().catch(() => new FormData());
  const written = form.get('text');
  let source: { name: string; type: string; size: number; text: string };
  if (typeof written === 'string') {
    const text = written.trim().slice(0, MAX_TEXT);
    if (text.length < 100) return fail('This text is too short to be a contract.', 422);
    source = { name: String(form.get('name') || 'New contract').slice(0, 120), type: 'text/plain', size: text.length, text };
  } else {
    const upload = await readUpload(form.get('file'));
    if (upload instanceof NextResponse) return upload;
    source = { name: upload.file.name.slice(0, 160), type: upload.type, size: upload.file.size, text: upload.text };
  }
  await connectDB();
  const contract = await Contract.create({ userId: user.userId, fileName: source.name, fileType: source.type, fileSize: source.size, ...digest(source.text) });
  return NextResponse.json({ id: contract.id }, { status: 201 });
}
