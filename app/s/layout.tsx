import type { Metadata } from 'next';

// A sharing link must not end up in a search engine, or in the referrer of another site.
export const metadata: Metadata = { title: 'Shared contract', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default function SharedLayout({ children }: { children: React.ReactNode }) {
  return children;
}
