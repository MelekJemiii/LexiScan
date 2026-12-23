import Link from 'next/link';
import Bars from './components/Bars';
import Icon from './components/Icon';
import { SiteClose, SiteTop } from './components/Site';
import TemplateCards from './components/TemplateCards';
import TryReview from './components/TryReview';

const LANES = [
  ['To check', [['Supplier terms', 'Bright Ferry', 'New', ''], ['Photo licence', 'Paper Kite Studio', '1 to discuss', 'medium']]],
  ['Negotiating', [['Services agreement', 'Example Studio', '3 to change', 'high']]],
  ['Ready to sign', [['Job offer', 'City Library', 'Nothing left to change', 'low']]],
  ['Signed', [['Office lease', 'Harbour Rooms', 'Next date 7 January', 'low'], ['Non-disclosure', 'Tide Labs', 'No dates', 'low']]],
] as const;

export default function HomePage() {
  return (
    <>
      <div className="hero">
        <SiteTop />
        <main className="wrap">
          <section className="hero-text">
            <h1>Contracts, without the headache</h1>
            <p className="lead">Upload a contract. See what is risky, agree on better words, and never miss a date. One place for you and the people who read it with you.</p>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link href="/register" className="btn btn-brand btn-big"><Icon name="up" size={24} /> Upload a contract</Link>
              <a href="#product" className="btn btn-dark btn-big"><Icon name="play" /> Try the sample</a>
            </div>
            <p className="assure">
              <span><Icon name="doc" /> PDF, Word, scans and photos</span>
              <span><Icon name="globe" /> English and French</span>
              <span><Icon name="lock" /> Private to your account</span>
            </p>
          </section>
          <section id="product" aria-label="Try it"><TryReview /></section>
        </main>
      </div>

      <section className="sec wrap">
        <h2 className="big">Everything around the signature, too</h2>
        <div className="bento">
          <article className="box box-7">
            <div><h3>See what they changed</h3><p>Upload the version they sent back. New risks get a flag.</p></div>
            <div className="two">
              <div className="card"><strong>Your version</strong><p>Payment within <del className="pill-high">thirty</del> days.</p><p>Notice of thirty days for both parties.</p></div>
              <div className="card"><strong>Their version</strong><p>Payment within <ins className="pill-low" style={{ textDecoration: 'none' }}>forty-five</ins> days.</p><p>Notice of thirty days for both parties.</p><p className="pill pill-high" style={{ whiteSpace: 'normal', marginTop: 8 }}>New: no work for competitors, one year</p></div>
            </div>
          </article>
          <article className="box box-5">
            <div><h3>Dates that warn you</h3><p>Renewals, notice periods and payments, in your own calendar with an alarm two weeks before.</p></div>
            <div className="card date"><time dateTime="2027-01-07">7<small>Jan</small></time><div>Last day to stop the <strong>office lease</strong></div></div>
            <div className="card date"><time dateTime="2027-01-22">22<small>Jan</small></time><div>Trial period ends, <strong>City Library</strong></div></div>
          </article>
          <article className="box box-green">
            <h3>Your rules, every time</h3>
            <ul className="checks">
              {['Paid within 30 days', 'A limit on what I can owe', 'My work is mine until paid'].map((r) => <li key={r}><Icon name="check" size={24} /> {r}</li>)}
              <li style={{ color: 'var(--pink-ink)' }}><Icon name="x" size={24} /> No non-compete</li>
            </ul>
          </article>
          <article className="box box-pink">
            <h3>The e-mail writes itself</h3>
            <div className="card"><p>Hello,</p><p>Thank you for sending the contract. I would like to settle three points before signing…</p></div>
            <p className="row"><span className="pill" style={{ background: 'var(--ink)', color: '#fff' }}>Friendly</span><span className="pill" style={{ background: '#fff' }}>Firm</span><span className="pill" style={{ background: '#fff' }}>Short</span></p>
          </article>
          <article className="box box-lilac">
            <h3>Ask all your contracts</h3>
            <p className="mine" style={{ alignSelf: 'flex-end' }}>Which ones renew by themselves?</p>
            <div className="card">Two contracts mention this: the <strong>office lease</strong> and <strong>hosting terms</strong>.</div>
          </article>
        </div>
      </section>

      <section className="sec wrap">
        <div className="split"><h2 className="big">It learned from real contracts</h2><p>We trained the reader on clauses that lawyers marked in 360 contracts, then tested it on 150 others that it had never seen.</p></div>
        <Bars />
        <p style={{ marginTop: 26 }}><Link className="btn btn-dark" href="/how-it-works">See every result</Link></p>
      </section>

      <section id="board" className="night">
        <div className="sec wrap">
          <div className="split"><h2 className="big">From “can you check this?” to signed</h2><p>Every contract has a place on the board, so you see who has to act and stop looking through old e-mails.</p></div>
          <div className="board">
            {LANES.map(([lane, cards]) => (
              <div key={lane} className="lane">
                <h3>{lane}</h3>
                {cards.map(([title, party, note, level]) => (
                  <div key={title} className="card"><strong>{title}</strong><span className="soft">{party}</span><span className={`pill ${level && `pill-${level}`}`}>{note}</span></div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sec wrap">
        <div className="split"><h2 className="big">Start from a fair one</h2><Link href="/templates" className="btn">See all templates</Link></div>
        <TemplateCards />
      </section>

      <section className="wrap">
        <div className="private">
          <div><h2 className="big" style={{ fontSize: '3.125rem', letterSpacing: '-0.045em' }}>Private by default</h2><p className="lead">A contract is personal. We treat it like that.</p></div>
          <dl>
            <div><dt>You choose who sees it</dt><dd>Share one contract by link, for reading and comments. Close the link when you want.</dd></div>
            <div><dt>Delete it for good</dt><dd>One contract, or your whole account and everything in it.</dd></div>
            <div><dt>Quotes you can check</dt><dd>An answer from the AI must quote the contract. A quote that is not in it is thrown away.</dd></div>
            <div><dt>It works without AI</dt><dd>The highlights, the fairer wording and the dates come from rules that never leave the server.</dd></div>
          </dl>
        </div>
      </section>
      <SiteClose />
    </>
  );
}
