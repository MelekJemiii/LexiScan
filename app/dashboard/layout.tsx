import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'My contracts', robots: { index: false } };

// proxy.ts already sends signed-out visitors to the sign-in page.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
