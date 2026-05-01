import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import Contract from '@/models/Contract';

export async function GET() {
  try {
    const payload = await getAuthUser();
    if (!payload) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const contracts = await Contract.find({ userId: payload.userId })
      .select('-extractedText')
      .sort({ createdAt: -1 })
      .limit(50);

    return NextResponse.json({ contracts });
  } catch (error) {
    console.error('List contracts error:', error);
    return NextResponse.json({ error: 'Failed to fetch contracts' }, { status: 500 });
  }
}