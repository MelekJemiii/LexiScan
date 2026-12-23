'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icon, { type IconName } from './Icon';
import Logo from './Logo';

const LINKS: [string, string, IconName][] = [
  ['/dashboard', 'Home', 'home'],
  ['/dashboard/contracts', 'Contracts', 'list'],
  ['/dashboard/dates', 'Dates', 'cal'],
  ['/dashboard/rules', 'My rules', 'check'],
  ['/templates', 'Templates', 'grid'],
  ['/dashboard/account', 'Account', 'user'],
];

export default function Nav() {
  const path = usePathname();
  const router = useRouter();
  return (
    <>
      <Logo href="/dashboard" />
      <nav aria-label="Workspace">
        {LINKS.map(([href, label, icon]) => (
          <Link key={href} href={href} className="side-link" aria-current={path === href ? 'page' : undefined}><Icon name={icon} /> {label}</Link>
        ))}
        <button className="side-link" onClick={async () => (await fetch('/api/auth/logout', { method: 'POST' }), router.push('/login'))}><Icon name="right" /> Sign out</button>
      </nav>
    </>
  );
}

/** The frame of every signed-in page except the review, which fills its own columns. */
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ws">
      <div className="side"><Nav /></div>
      <main className="main">{children}</main>
    </div>
  );
}
