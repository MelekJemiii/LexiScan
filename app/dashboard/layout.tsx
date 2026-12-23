'use client';
import { useRouter } from 'next/navigation';
import Logo from '../components/Logo';

// proxy.ts already sends signed-out visitors to the sign-in page.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const signOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };
  return (
    <div className="wrap">
      <header className="top">
        <Logo href="/dashboard" />
        <nav><button className="btn" onClick={signOut}>Sign out</button></nav>
      </header>
      <main style={{ paddingBottom: 60 }}>{children}</main>
    </div>
  );
}
