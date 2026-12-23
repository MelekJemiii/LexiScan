import type { Metadata } from 'next';
import { connection } from 'next/server';
import '@fontsource-variable/figtree';
import './globals.css';
import { ToastProvider } from './components/Toast';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')),
  title: { default: 'LexiScan: contracts, without the headache', template: '%s | LexiScan' },
  description: 'Upload a contract and see the clauses to push back on, better wording to propose, and the dates you must not miss.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection(); // every page is made on request, because its security number is new each time
  return (
    <html lang="en">
      <body><ToastProvider>{children}</ToastProvider></body>
    </html>
  );
}
