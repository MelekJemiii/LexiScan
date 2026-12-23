import { createHash } from 'crypto';
import { NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { analyze, type Finding } from './analyzer';
import { getAuthUser } from './auth';
import { suggestDates } from './dates';
import { isBomb, typeOf } from './files';
import { extractText, joinLines } from './ocr';
import Contract, { type IContract } from '@/models/Contract';

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The signed-in user's contract, or the error response to send back. */
export async function ownContract(id: string): Promise<IContract | NextResponse> {
  const user = await getAuthUser();
  if (!user) return fail('Please sign in again.', 401);
  const contract = isValidObjectId(id) ? await Contract.findOne({ _id: id, userId: user.userId }) : null;
  return contract ?? fail('Contract not found', 404);
}

/** The fingerprint of a sharing link. The database holds only this in the clear, so a stolen copy opens no contract. */
export const linkKey = (token: string) => createHash('sha256').update(token).digest('hex');

export const SHARE_DAYS = 30;
/** A link without an end date comes from an older version. It stays open until its owner closes it. */
export const isOpen = (c: IContract) => Boolean(c.share && (!c.shareUntil || c.shareUntil.getTime() > Date.now()));

const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_TEXT = 400_000;

/** The text of an uploaded file, or the error response to send back. */
export async function readUpload(file: FormDataEntryValue | null): Promise<{ file: File; type: string; text: string } | NextResponse> {
  if (!(file instanceof File)) return fail('Choose a file first.', 400);
  if (file.size > MAX_FILE_SIZE) return fail('The file is over 10 MB. Try a smaller one.', 413);
  const buffer = Buffer.from(await file.arrayBuffer());
  const type = typeOf(buffer);
  if (!type) return fail('Use a PDF, a Word file (.docx), or a PNG, JPG or WebP picture.', 415);
  if (isBomb(buffer, type)) return fail('This Word file unpacks to far too much data. Save it again and retry.', 413);
  let text: string;
  try {
    text = joinLines(await extractText(buffer, type)).slice(0, MAX_TEXT);
  } catch (error) {
    console.error('Text extraction failed:', error);
    return fail('This file could not be read. It may be damaged or password-protected.', 422);
  }
  if (text.trim().length < 100) return fail('Almost no text was found. Try a sharper scan, or the original file.', 422);
  return { file, type, text };
}

/** Where the clauses stand, in thousandths of the text, for the small drawing of the contract. It says nothing about their words. */
const mapOf = (findings: Finding[], length: number) => findings.map((f) => `${f.severity[0]}${Math.round((f.start / length) * 1000)}-${Math.round((f.end / length) * 1000)}`).join(' ');

/** What the lists need to know about a text, stored next to it. */
export function digest(text: string) {
  const { score, findings, facts } = analyze(text);
  return { extractedText: text, score, findingCount: findings.filter((f) => f.severity !== 'low').length, party: facts.parties[0] ?? '', dates: suggestDates(text), map: mapOf(findings, text.length) };
}
