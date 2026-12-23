import type { Metadata } from 'next';
import { encrypts } from '@/lib/crypt';
import { SiteClose, SiteTop } from '../components/Site';

export const metadata: Metadata = { title: 'Privacy' };

export default function PrivacyPage() {
  return (
    <>
      <SiteTop />
      <main className="wrap prose">
        <h1>What happens to your contracts</h1>
        <h2>On the home page</h2>
        <p>The sample and any text you paste there are read in your browser. Nothing is sent and nothing is saved.</p>
        <h2>In your account</h2>
        <p>LexiScan keeps the text of your contract, not the file. It also keeps your comments, dates and changes. Only you can open them, unless you create a sharing link.</p>
        {encrypts() && <p>The text and the comments are encrypted before they reach the database. A stolen copy of the database cannot be read.</p>}
        <h2>With the AI</h2>
        <p>When you ask a question, write an e-mail or adapt a wording, the clauses needed for that go to the AI service set up for this site. If no AI is set up, nothing leaves the server and you still get the highlights, the fairer wording and the search.</p>
        <h2>Sharing links</h2>
        <p>Anyone who has the link can read that one contract and comment on it. They do not see your other contracts, your rules or your e-mail address. A link closes by itself after 30 days, and you can close it at any time. You see how often it was opened.</p>
        <h2>Deleting</h2>
        <p>Deleting a contract removes its text, versions and comments. Deleting your account removes everything.</p>
      </main>
      <SiteClose />
    </>
  );
}
