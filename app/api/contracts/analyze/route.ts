import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { analyzeContract } from '@/lib/analyzer';
import Contract from '@/models/Contract';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  try {
    const payload = await getAuthUser();

    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { contractId, force } = await req.json();

    if (!contractId) {
      return NextResponse.json(
        { error: 'Contract ID is required' },
        { status: 400 }
      );
    }

    await connectDB();

    const contract = await Contract.findOne({
      _id: contractId,
      userId: payload.userId,
    });

    if (!contract) {
      return NextResponse.json(
        { error: 'Contract not found' },
        { status: 404 }
      );
    }

    // Prevent infinite frontend retry / duplicate processing
    // (a run older than the route's time limit crashed, so it may start again)
    const running = Date.now() - contract.updatedAt.getTime() < maxDuration * 1000;
    if (contract.status === 'processing' && running) {
      return NextResponse.json(
        { error: 'Analysis already in progress' },
        { status: 409 }
      );
    }

    if (contract.status === 'analyzed' && !force) {
      return NextResponse.json({
        message: 'Already analyzed',
        analysisResult: contract.analysisResult,
        contractId: contract._id,
      });
    }

    if (
      !contract.extractedText ||
      contract.extractedText.trim().length < 10
    ) {
      contract.status = 'error';
      contract.errorMessage = 'No extractable text found in document';
      await contract.save();

      return NextResponse.json(
        {
          error:
            'No text could be extracted from this document. Please upload a clearer or non-scanned PDF.',
        },
        { status: 422 }
      );
    }

    // Mark as processing
    contract.status = 'processing';
    await contract.save();

    try {
      const result = await analyzeContract(contract.extractedText);

      contract.analysisResult = {
        ...result,
        analyzedAt: new Date(),
      };

      contract.status = 'analyzed';
      contract.errorMessage = null;

      await contract.save();

      return NextResponse.json({
        message: 'Analysis complete',
        analysisResult: contract.analysisResult,
        contractId: contract._id,
      });
    } catch (analysisError) {
      console.error('Analysis failed:', analysisError);

      contract.status = 'error';
      contract.errorMessage =
        analysisError instanceof Error
          ? analysisError.message
          : 'Analysis failed';

      await contract.save();

      return NextResponse.json(
        { error: contract.errorMessage },
        { status: 500 }
      );
    }
  } catch (error: unknown) {
    console.error('Analyze route error:', error);

    const message =
      error instanceof Error ? error.message : 'Analysis failed';

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
