'use client';
import { useMemo, useState } from 'react';
import { analyze } from '@/lib/analyzer';
import { emailFor, searchAnswer } from '@/lib/offline';
import { SAMPLE_CONTRACT } from '@/lib/sample';
import ContractReview from './ContractReview';

/** The whole review, in the browser: nothing is sent or saved. */
export default function TryReview() {
  const [text, setText] = useState(SAMPLE_CONTRACT);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const analysis = useMemo(() => analyze(text), [text]);

  return (
    <div>
      <div className="try-bar">
        {editing ? (
          <form className="paste" onSubmit={(e) => (e.preventDefault(), setText(draft.trim()), setEditing(false))}>
            <textarea className="input" rows={8} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste the text of a contract, in English or French" aria-label="Contract text" />
            <div>
              <button className="btn btn-primary" disabled={draft.trim().length < 100}>Check this text</button>
              <button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button>
              <span>It stays in your browser.</span>
            </div>
          </form>
        ) : (
          <>
            <p>{text === SAMPLE_CONTRACT ? 'This is a sample contract. Click any highlight.' : 'Your text, checked in your browser.'}</p>
            <button className="btn" onClick={() => setEditing(true)}>Paste your own</button>
            {text !== SAMPLE_CONTRACT && <button className="btn" onClick={() => setText(SAMPLE_CONTRACT)}>Back to the sample</button>}
          </>
        )}
      </div>
      <ContractReview
        key={text}
        text={text}
        analysis={analysis}
        actions={{ ask: async (q) => searchAnswer(text, q), email: async (f, m) => emailFor(analysis, f, m) }}
      />
    </div>
  );
}
