import type { Metadata } from 'next';
import Bars from '../components/Bars';
import { SiteClose, SiteTop } from '../components/Site';

export const metadata: Metadata = { title: 'How it works', description: 'How LexiScan reads a contract, how often it is right, and how your contracts are protected.' };

// npm run evaluate, on the 150 contracts of scripts/test-contracts.json
const KINDS: [string, number, number][] = [
  ['Which law applies', 98, 96],
  ['Who can hand over the contract', 96, 94],
  ['A limit on liability', 93, 96],
  ['You must be insured', 89, 95],
  ['You cannot hire their people', 94, 89],
  ['They can check your books', 93, 87],
  ['A right you cannot take back', 90, 90],
  ['How it renews', 87, 90],
  ['You promise not to go to court', 74, 94],
  ['Who owns the work', 81, 74],
  ['No limit on what you owe', 90, 66],
  ['You must buy or deliver a minimum', 79, 71],
  ['Part of the income is shared', 94, 61],
  ['It can end without a reason', 96, 58],
  ['Exclusivity', 69, 71],
  ['Fixed penalties', 80, 62],
  ['Duties that go on after the end', 71, 64],
  ['How long you guarantee it', 68, 65],
  ['You cannot work with competitors', 69, 62],
  ['If a company is sold', 68, 57],
  ['They get the first offer', 57, 65],
];

export default function HowItWorksPage() {
  return (
    <>
      <SiteTop />
      <main className="wrap">
        <section className="sec">
          <div className="split"><h1 className="big">How it reads, and how often it is right</h1><p>A small model reads every sentence of your contract. It runs on our server in a fraction of a second, without any AI service.</p></div>
          <Bars />
          <p className="soft" style={{ marginTop: 22, maxWidth: '72ch' }}>Measured on 150 contracts that were kept apart from the training. These are the 18 kinds that the first model knew, so that the numbers stay comparable. Keyword search only knew 11 of them. The contracts and the marks come from CUAD, made by lawyers for The Atticus Project (CC BY 4.0). They are American business contracts in English, so expect less on a very different text.</p>
        </section>

        <section className="sec">
          <div className="split"><h2 className="big">Clause by clause</h2><p>Some clauses are easy. For others, such as penalties, it warns you too often. That is on purpose: a false alarm costs a minute, a missed clause can cost much more.</p></div>
          <div style={{ overflowX: 'auto' }}>
            <table className="results">
              <thead><tr><th scope="col">Kind of clause</th><th scope="col"><i className="dot key-found" /> Found</th><th scope="col"><i className="dot key-right" /> Right when it says so</th></tr></thead>
              <tbody>
                {KINDS.map(([name, found, right]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td><span className="meter"><i className="key-found" style={{ width: `${found}%` }} /></span>{found}%</td>
                    <td><span className="meter"><i className="key-right" style={{ width: `${right}%` }} /></span>{right}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="soft" style={{ marginTop: 18, maxWidth: '72ch' }}>Seven more kinds, such as indemnity and arbitration, are found by their wording only. So is everything in French.</p>
        </section>

        <section className="sec">
          <h2 className="big" style={{ marginBottom: 34 }}>How your contracts are protected</h2>
          <div className="bento bento-2">
            <article className="box box-lilac"><h3>Unreadable if stolen</h3><p>Texts, file names, comments and new wording are encrypted before they reach the database, with AES-256, when the site has its key set up.</p></article>
            <article className="box box-green"><h3>Your phone as a second key</h3><p>Turn on two-step sign-in and a stolen password is not enough. Eight backup codes cover a lost phone.</p></article>
            <article className="box box-yellow"><h3>Leaked passwords are refused</h3><p>A new password is compared with the ones published in data leaks. Only five characters of its fingerprint leave the site.</p></article>
            <article className="box box-pink"><h3>Links that close</h3><p>A sharing link ends after 30 days, shows how often it was opened, and closes at once when you say so.</p></article>
          </div>
        </section>
      </main>
      <SiteClose />
    </>
  );
}
