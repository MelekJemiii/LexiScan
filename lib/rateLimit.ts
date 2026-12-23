import { connectDB } from './mongodb';
import Limit from '@/models/Limit';

/**
 * Counts attempts in the database, so that a limit holds across restarts and across servers.
 * One atomic update per attempt: two requests at the same moment cannot both take the last place.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<{ allowed: boolean }> {
  await connectDB();
  const slot = Math.floor(Date.now() / windowMs);
  const count = async () =>
    (await Limit.findOneAndUpdate({ _id: `${key}:${slot}` }, { $inc: { count: 1 }, $setOnInsert: { until: new Date((slot + 1) * windowMs) } }, { upsert: true, returnDocument: 'after' }))!.count;
  // Two first attempts at once can both try to insert: the second one simply counts again.
  return { allowed: (await count().catch(count)) <= limit };
}

/** The address that the nearest proxy saw. Earlier entries of the header can be made up by the visitor. */
export function getClientIP(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
}
