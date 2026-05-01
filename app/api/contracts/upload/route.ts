import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { extractText, validateFileType } from '@/lib/ocr';
import Contract from '@/models/Contract';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(req: NextRequest) {
  try {
    const payload = await getAuthUser();
    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (!validateFileType(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Only PDF, PNG, JPG, and WebP are allowed.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File too large. Maximum size is 10MB.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Extract text
    let extractedText = '';
    try {
      extractedText = await extractText(buffer, file.type);
    } catch (ocrError) {
      console.error('OCR error:', ocrError);
      extractedText = '';
    }

    await connectDB();

    const contract = await Contract.create({
      userId: payload.userId,
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
      extractedText,
      status: 'uploaded',
    });

    return NextResponse.json(
      {
        message: 'Contract uploaded successfully',
        contract: {
          id: contract._id,
          fileName: contract.fileName,
          fileType: contract.fileType,
          fileSize: contract.fileSize,
          status: contract.status,
          extractedText: extractedText.slice(0, 200) + (extractedText.length > 200 ? '...' : ''),
          createdAt: contract.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error('Upload error:', error);
    const message = error instanceof Error ? error.message : 'Upload failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}