import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import Contract from '@/models/Contract';

export async function GET() {
  try {
    const payload = await getAuthUser();
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await connectDB();

    const [total, analyzed, high, medium, low] = await Promise.all([
      Contract.countDocuments({ userId: payload.userId }),
      Contract.countDocuments({ userId: payload.userId, status: 'analyzed' }),
      Contract.countDocuments({ userId: payload.userId, 'analysisResult.score': 'High' }),
      Contract.countDocuments({ userId: payload.userId, 'analysisResult.score': 'Medium' }),
      Contract.countDocuments({ userId: payload.userId, 'analysisResult.score': 'Low' }),
    ]);

    return NextResponse.json({ stats: { total, analyzed, high, medium, low } });
  } catch (error) {
    console.error('Stats error:', error);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}