import type { Metadata } from 'next';
import '@fontsource-variable/public-sans';
import '@fontsource-variable/source-serif-4';
import './globals.css';
import { ToastProvider } from './components/Toast';

export const metadata: Metadata = {
  title: { default: 'LexiScan: see what you are signing', template: '%s | LexiScan' },
  description: 'Upload a contract and see the clauses to push back on, what is missing, and what to ask for.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><ToastProvider>{children}</ToastProvider></body>
    </html>
  );
}
