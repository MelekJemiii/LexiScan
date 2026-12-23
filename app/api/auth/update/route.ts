import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAuthUser, startSession } from '@/lib/auth';
import { fail } from '@/lib/contracts';
import { checkPassword, hashPassword, refusal } from '@/lib/passwords';
import { rateLimit } from '@/lib/rateLimit';
import User from '@/models/User';

const Body = z.union([z.object({ name: z.string().trim().min(1).max(60) }), z.object({ currentPassword: z.string().max(200), newPassword: z.string().max(200) })]);

export async function PATCH(req: NextRequest) {
  const auth = await getAuthUser();
  if (!auth) return fail('Please sign in again.', 401);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail('That change is not valid.', 400);
  const user = await User.findById(auth.userId);
  if (!user) return fail('Please sign in again.', 401);

  if ('name' in body.data) {
    user.name = body.data.name;
    await user.save();
    return NextResponse.json({ saved: true });
  }
  if (!(await rateLimit(`password:${auth.userId}`, 5, 15 * 60_000)).allowed) return fail('Too many attempts. Wait 15 minutes.', 429);
  if (!(await checkPassword(body.data.currentPassword, user.password))) return fail('Your current password is not correct.', 403);
  const weak = await refusal(body.data.newPassword, user.email, user.name);
  if (weak) return fail(weak, 400);
  user.password = await hashPassword(body.data.newPassword);
  user.session = (user.session ?? 0) + 1; // signs out every other device
  await user.save();
  return startSession(NextResponse.json({ saved: true }), user);
}
