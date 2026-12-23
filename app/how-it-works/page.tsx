import type { Metadata } from 'next';
import Bars from '../components/Bars';
import { SiteClose, SiteTop } from '../components/Site';

export const metadata: Metadata = { title: 'How it works', description: 'How LexiScan reads a contract, how often it is right, and how your contracts are protected.' };

// npm run evaluate, on the 150 contracts of scripts/test-contracts.json
const KINDS: [string, number, number][] = [
  ['Which law applies', 98, 96],
  ['Who can hand over the contract', 97, 94],
  ['A limit on liability', 94, 90],
  ['They can check your books', 95, 87],
  ['A right you cannot take back', 81, 89],
  ['How it renews', 83, 94],
  ['You must be insured', 77, 97],
  ['You cannot hire their people', 72, 93],
  ['You promise not to go to court', 70, 89],
  ['It can end without a reason', 85, 69],
  ['Part of the income is shared', 89, 66],
  ['Exclusivity', 78, 70],
  ['You must buy or deliver a minimum', 87, 63],
  ['No limit on what you owe', 93, 54],
  ['Fixed penalties', 80, 57],
  ['Who owns the work', 63, 69],
  ['Duties that go on after the end', 71, 62],
  ['You cannot work with competitors', 74, 58],
];

export default function HowItWorksPage() {
  return (
    <>
      <SiteTop />
      <main className="wrap">
        <section className="sec">
          <div className="split"><h1 className="big">How it reads, and how often it is right</h1><p>A small model reads every sentence of your contract. It runs on our server in a fraction of a second, without any AI service.</p></div>
          <Bars />
          <p className="soft" style={{ marginTop: 22, maxWidth: '72ch' }}>Measured on 150 contracts that were kept apart from the training. The older version only knew 11 of these 18 kinds. The contracts and the marks come from CUAD, made by lawyers for The Atticus Project (CC BY 4.0). They are American business contracts in English, so expect less on a very different text.</p>
        </section>

        <section className="sec">
          <div className="split"><h2 className="big">Clause by clause</h2><p>Some clauses are easy. For others, such as penalties, it warns you too often. That is on purpose: a false alarm costs a minute, a missed clause can cost much more.</p></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="results">
              <thead><tr><th scope="col">Kind of clause</th><th scope="col">Found</th><th scope="col">Right when it says so</th></tr></thead>
              <tbody>{KINDS.map(([name, found, right]) => <tr key={name}><td>{name}</td><td>{found}%</td><td>{right}%</td></tr>)}</tbody>
            </table>
          </div>
          <p className="soft" style={{ marginTop: 18, maxWidth: '72ch' }}>Seven more kinds, such as indemnity and arbitration, are found by their wording only. So is everything in French.</p>
        </section>

        <section className="sec">
          <h2 className="big" style={{ marginBottom: 34 }}>How your contracts are protected</h2>
          <div className="bento">
            <article className="box box-lilac"><h3>Unreadable if stolen</h3><p>Texts and comments are encrypted before they reach the database, with AES-256, when the site has its key set up.</p></article>
            <article className="box box-green"><h3>Your phone as a second key</h3><p>Turn on two-step sign-in and a stolen password is not enough. Eight backup codes cover a lost phone.</p></article>
            <article className="box box-pink"><h3>Links that close</h3><p>A sharing link ends after 30 days, shows how often it was opened, and closes at once when you say so.</p></article>
          </div>
        </section>
      </main>
      <SiteClose />
    </>
  );
}
