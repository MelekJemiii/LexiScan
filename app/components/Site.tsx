import Link from 'next/link';
import Logo from './Logo';

export function SiteTop() {
  return (
    <header className="top wrap">
      <Logo />
      <nav aria-label="Site">
        <Link href="/#product">Product</Link>
        <Link href="/#board">Follow-up</Link>
        <Link href="/templates">Templates</Link>
        <Link href="/how-it-works">How it works</Link>
        <Link href="/privacy">Privacy</Link>
      </nav>
      <Link href="/login" className="push">Sign in</Link>
      <Link href="/register" className="btn btn-brand">Start free</Link>
    </header>
  );
}

export function SiteClose() {
  return (
    <footer className="close">
      <div className="wrap">
        <h2>Got a contract to sign?</h2>
        <Link href="/register" className="btn btn-white btn-big">Check it now</Link>
        <p>LexiScan helps you read. It does not replace a lawyer.</p>
        <nav aria-label="Footer">
          <strong>LexiScan</strong>
          <Link href="/#product">Product</Link>
          <Link href="/templates">Templates</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/privacy">Privacy</Link>
        </nav>
      </div>
    </footer>
  );
}
