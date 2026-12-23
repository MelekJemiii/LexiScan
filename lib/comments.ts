import { randomUUID } from 'crypto';
import { z } from 'zod';
import type { IContract } from '@/models/Contract';

export const NewComment = z.object({ clause: z.string().max(40).default(''), text: z.string().trim().min(1).max(1000), author: z.string().trim().max(60).optional() });
export const MAX_COMMENTS = 200;

/** One atomic push, so that two people writing at the same time both keep their comment. */
export async function addComment(contract: IContract, data: z.infer<typeof NewComment>, author: string, guest: boolean) {
  const comment = { id: randomUUID(), clause: data.clause, text: data.text, author, guest, at: new Date() };
  await contract.updateOne({ $push: { comments: { $each: [comment], $slice: -MAX_COMMENTS } } });
  return comment;
}
