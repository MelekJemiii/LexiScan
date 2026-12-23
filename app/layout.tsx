import type { Metadata } from 'next';
import '@fontsource-variable/figtree';
import './globals.css';
import { ToastProvider } from './components/Toast';

export const metadata: Metadata = {
  title: { default: 'LexiScan: contracts, without the headache', template: '%s | LexiScan' },
  description: 'Upload a contract and see the clauses to push back on, better wording to propose, and the dates you must not miss.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><ToastProvider>{children}</ToastProvider></body>
    </html>
  );
}
