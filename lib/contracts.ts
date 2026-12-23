import { NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { analyze } from './analyzer';
import { getAuthUser } from './auth';
import { suggestDates } from './dates';
import { connectDB } from './mongodb';
import { extractText, joinLines, validateFileType } from './ocr';
import Contract, { type IContract } from '@/models/Contract';

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The signed-in user's contract, or the error response to send back. */
export async function ownContract(id: string): Promise<IContract | NextResponse> {
  const user = await getAuthUser();
  if (!user) return fail('Please sign in again.', 401);
  await connectDB();
  const contract = isValidObjectId(id) ? await Contract.findOne({ _id: id, userId: user.userId }) : null;
  return contract ?? fail('Contract not found', 404);
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_TEXT = 400_000;

/** The text of an uploaded file, or the error response to send back. */
export async function readUpload(file: FormDataEntryValue | null): Promise<{ file: File; text: string } | NextResponse> {
  if (!(file instanceof File)) return fail('Choose a file first.', 400);
  if (!validateFileType(file.type)) return fail('Use a PDF, a Word file (.docx), or a PNG, JPG or WebP picture.', 415);
  if (file.size > MAX_FILE_SIZE) return fail('The file is over 10 MB. Try a smaller one.', 413);
  let text: string;
  try {
    text = joinLines(await extractText(Buffer.from(await file.arrayBuffer()), file.type)).slice(0, MAX_TEXT);
  } catch (error) {
    console.error('Text extraction failed:', error);
    return fail('This file could not be read. It may be damaged or password-protected.', 422);
  }
  if (text.trim().length < 100) return fail('Almost no text was found. Try a sharper scan, or the original file.', 422);
  return { file, text };
}

/** What the lists need to know about a text, stored next to it. */
export function digest(text: string) {
  const { score, findings, facts } = analyze(text);
  return { extractedText: text, score, findingCount: findings.filter((f) => f.severity !== 'low').length, party: facts.parties[0] ?? '', dates: suggestDates(text) };
}
