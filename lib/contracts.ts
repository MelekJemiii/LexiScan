import { NextResponse } from 'next/server';
import { isValidObjectId } from 'mongoose';
import { getAuthUser } from './auth';
import { connectDB } from './mongodb';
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
