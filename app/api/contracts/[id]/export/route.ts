import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { generateReport } from '@/lib/report';
import Contract from '@/models/Contract';

export const runtime = 'nodejs';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const payload = await getAuthUser();
    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await connectDB();

    const contract = await Contract.findOne({ _id: id, userId: payload.userId });
    if (!contract) {
      return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
    }
    if (!contract.analysisResult) {
      return NextResponse.json({ error: 'Contract has not been analyzed yet' }, { status: 422 });
    }

    const pdfBuffer = generateReport({
      fileName: contract.fileName,
      createdAt: contract.createdAt,
      analysisResult: contract.analysisResult,
    });

    const safeName = contract.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    return new NextResponse(pdfBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="lexiscan-report-${safeName}.pdf"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 });
  }
}
