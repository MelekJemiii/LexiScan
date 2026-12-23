import { NextRequest, NextResponse } from 'next/server';
import { analyze } from '@/lib/analyzer';
import { getAuthUser } from '@/lib/auth';
import { fail } from '@/lib/contracts';
import { connectDB } from '@/lib/mongodb';
import { extractText, validateFileType } from '@/lib/ocr';
import { rateLimit } from '@/lib/rateLimit';
import Contract from '@/models/Contract';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TEXT = 400_000;

export async function GET() {
  const user = await getAuthUser();
  if (!user) return fail('Please sign in again.', 401);
  await connectDB();
  const contracts = await Contract.find({ userId: user.userId }).select('-extractedText -rewrites').sort({ createdAt: -1 }).limit(100);
  return NextResponse.json({ contracts });
}

/** Upload a file, read its text and analyse it. */
export async function POST(req: NextRequest) {
  const user = await getAuthUser();
  if (!user) return fail('Please sign in again.', 401);
  if (!rateLimit(`upload:${user.userId}`, 20, 60 * 60_000).allowed) return fail('You can upload 20 contracts an hour. Try again later.', 429);

  const file = (await req.formData()).get('file');
  if (!(file instanceof File)) return fail('Choose a file first.', 400);
  if (!validateFileType(file.type)) return fail('Use a PDF, PNG, JPG or WebP file.', 415);
  if (file.size > MAX_FILE_SIZE) return fail('The file is over 10 MB. Try a smaller one.', 413);

  let text: string;
  try {
    text = (await extractText(Buffer.from(await file.arrayBuffer()), file.type)).slice(0, MAX_TEXT);
  } catch (error) {
    console.error('Text extraction failed:', error);
    return fail('This file could not be read. It may be damaged or password-protected.', 422);
  }
  if (text.trim().length < 100) return fail('Almost no text was found. Try a sharper scan, or the original PDF.', 422);

  await connectDB();
  const { score, findings } = analyze(text);
  const contract = await Contract.create({ userId: user.userId, fileName: file.name, fileType: file.type, fileSize: file.size, extractedText: text, score, findingCount: findings.length });
  return NextResponse.json({ id: contract.id }, { status: 201 });
}
