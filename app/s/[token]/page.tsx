'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { Finding } from '@/lib/analyzer';
import { api, message } from '@/lib/client';
import { Bubble, LEVELS, Paper, type Note } from '../../components/ContractReview';
import Logo from '../../components/Logo';

/** What a guest sees: the contract, the highlights and the conversation. */
export default function SharedPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<{ name: string; text: string; findings: Finding[]; comments: Note[] } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => void api<NonNullable<typeof data>>(`/api/shared/${token}`).then(setData, (e) => setError(message(e))), [token]);

  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const { author, text } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setError('');
    try {
      const note = await api<Note>(`/api/shared/${token}`, 'POST', { clause: active ?? '', author, text });
      setData((d) => d && { ...d, comments: [...d.comments, note] });
      (form.elements.namedItem('text') as HTMLTextAreaElement).value = '';
    } catch (err) {
      setError(message(err));
    }
    setBusy(false);
  };
  const finding = data?.findings.find((f) => f.id === active);
  const notes = data?.comments.filter((c) => (active ? c.clause === active : true)) ?? [];

  return (
    <div className="guest">
      <header className="top wrap"><Logo /></header>
      {!data ? <main className="wrap"><p className={error ? 'error' : 'empty'}>{error || 'Opening the contract…'}</p></main> : (
        <main className="review">
          <div className="bar"><h1>{data.name}</h1><span className="soft">Shared with you for reading and comments</span></div>
          <section className="paper"><Paper text={data.text} findings={data.findings} active={active} comments={data.comments} onPick={(id) => setActive(id === active ? null : id)} /></section>
          <aside className="panel">
            <div className="stick">
              <div className="pane">
                {finding ? <><span className={`pill pill-${finding.severity}`} style={{ justifySelf: 'start' }}>{LEVELS[finding.severity]}</span><h2>{finding.title}</h2><p className="soft">{finding.why}</p></> : <><h2>Comments</h2><p className="soft">Click a highlight to comment on that clause.</p></>}
                {notes.map((n) => <div key={n.id}>{!active && n.clause && <span className="soft">{data.findings.find((f) => f.id === n.clause)?.title}</span>}<Bubble note={n} /></div>)}
                <form className="pane" onSubmit={send}>
                  <label className="field">Your name<input className="input" name="author" required maxLength={60} autoComplete="name" /></label>
                  <label className="field">{finding ? 'Comment on this clause' : 'Comment on the contract'}<textarea className="input" name="text" rows={4} required maxLength={1000} /></label>
                  {error && <p className="error" role="alert">{error}</p>}
                  <button className="btn btn-brand" disabled={busy}>Send</button>
                </form>
              </div>
            </div>
          </aside>
        </main>
      )}
    </div>
  );
}
