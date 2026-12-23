import type { ContractDate } from './dates';
import type { Stage } from '@/models/Contract';

export interface Row {
  id: string;
  name: string;
  score: 'Low' | 'Medium' | 'High' | null;
  count: number;
  map: string;
  stage: Stage;
  party: string;
  dates: ContractDate[];
  shared: boolean;
  version: number;
  comments: number;
  createdAt: string;
  updatedAt: string;
}

/** Colour of the result: green only when there is nothing to look at. */
export const level = (r: Row) => (!r.count ? 'low' : r.score === 'High' ? 'high' : 'medium');

/** Calls the API and turns every failure into a message that can be shown. */
export async function api<T>(url: string, method = 'GET', body?: object | FormData): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method, ...(body instanceof FormData ? { body } : body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  } catch {
    throw new Error('No connection. Check your network and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && location.pathname.startsWith('/dashboard')) location.assign('/login');
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data;
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
