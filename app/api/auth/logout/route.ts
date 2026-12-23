import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/token';

export async function POST() {
  const response = NextResponse.json({ message: 'Logged out' });
  response.cookies.set(SESSION_COOKIE, '', { path: '/', maxAge: 0, httpOnly: true, secure: process.env.NODE_ENV === 'production' });
  return response;
}