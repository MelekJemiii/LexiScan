import Link from 'next/link';
import Logo from './components/Logo';
import TryReview from './components/TryReview';

const REASONS = [
  ['It shows its proof', 'Every warning is a highlight in your own contract. Quotes written by the AI are checked against the text, and dropped if they are not there.'],
  ['It sees what is not there', 'A contract without a payment deadline or a limit on liability looks harmless. LexiScan lists the protections it could not find, with a clause to add.'],
  ['It helps you answer', 'Pick the points that matter to you and get an e-mail to send back, or a fairer version of each clause with the changes marked.'],
];

export default function HomePage() {
  return (
    <div className="wrap">
      <header className="top">
        <Logo />
        <nav>
          <Link href="/login" className="btn">Sign in</Link>
          <Link href="/register" className="btn btn-primary">Create account</Link>
        </nav>
      </header>
      <section className="hero">
        <h1>See what you are about to sign</h1>
        <p>LexiScan marks the clauses to push back on, tells you what is missing and helps you ask for better terms. In English and French.</p>
      </section>
      <main><TryReview /></main>
      <section className="reasons">
        {REASONS.map(([title, text]) => (
          <div key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        ))}
      </section>
      <footer className="foot">LexiScan helps you prepare. It is not legal advice, so talk to a lawyer before you sign something important.</footer>
    </div>
  );
}
