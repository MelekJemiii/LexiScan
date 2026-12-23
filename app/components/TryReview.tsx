'use client';
import { useMemo, useState } from 'react';
import { analyze } from '@/lib/analyzer';
import { emailTemplate, searchAnswer, wishesFor } from '@/lib/offline';
import { SAMPLE_CONTRACT } from '@/lib/sample';
import ContractReview from './ContractReview';
import Icon from './Icon';

/** The whole review, in the browser: nothing is sent or saved. */
export default function TryReview() {
  const [text, setText] = useState(SAMPLE_CONTRACT);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const analysis = useMemo(() => analyze(text), [text]);
  const sample = text === SAMPLE_CONTRACT;

  return (
    <>
      <div className="window">
        <ContractReview
          key={text}
          name={sample ? 'Freelance services agreement' : 'Your contract'}
          text={text}
          analysis={analysis}
          side={<p className="row" style={{ padding: '0 10px', fontWeight: 700 }}><Icon name="doc" /> Review</p>}
          actions={{ ask: async (q) => searchAnswer(text, q), email: async (f, m, tone, wording) => emailTemplate(wishesFor(analysis, f, m, wording), tone) }}
        />
      </div>
      <div className="try">
        {editing ? (
          <form onSubmit={(e) => (e.preventDefault(), setText(draft.trim()), setEditing(false))}>
            <textarea className="input" rows={8} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste the text of a contract, in English or French" aria-label="Contract text" />
            <div className="row">
              <button className="btn btn-brand" disabled={draft.trim().length < 100}>Check this text</button>
              <button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button>
              <span className="soft">It stays in your browser.</span>
            </div>
          </form>
        ) : (
          <>
            <span className="soft">{sample ? 'A sample contract. Click any highlight.' : 'Your text, checked in your browser.'}</span>
            <button className="btn" onClick={() => setEditing(true)}>Paste your own</button>
            {!sample && <button className="btn" onClick={() => setText(SAMPLE_CONTRACT)}>Back to the sample</button>}
          </>
        )}
      </div>
    </>
  );
}
