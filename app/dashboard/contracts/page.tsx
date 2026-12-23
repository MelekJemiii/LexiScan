'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { Across } from '@/lib/assistant';
import { api, level, message, type Row } from '@/lib/client';
import { daysUntil, showDate } from '@/lib/dates';
import { Shell } from '../../components/Nav';
import Scan from '../../components/Scan';
import { useToast } from '../../components/Toast';

const STAGE = { check: 'To check', negotiating: 'Negotiating', ready: 'Ready to sign', signed: 'Signed' };

export default function ContractsPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<Across | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(() => api<{ contracts: Row[] }>('/api/contracts').then((d) => setRows(d.contracts), (e) => setError(message(e))), []);
  useEffect(() => void load(), [load]);

  const ask = async (q: string) => {
    setBusy(true);
    setError('');
    setQuestion(q);
    try {
      setAnswer(await api<Across>('/api/ask', 'POST', { question: q }));
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  };
  const remove = async (row: Row) => {
    if (!confirm(`Delete "${row.name}", its versions and its comments? This cannot be undone.`)) return;
    try {
      await api(`/api/contracts/${row.id}`, 'DELETE');
      toast('Contract deleted');
    } catch (e) {
      toast(message(e));
    }
    load();
  };

  return (
    <Shell>
      <div className="page-head"><h1>All in one place</h1></div>
      <div className="pane" style={{ maxWidth: 760, marginBottom: 40 }}>
        <form className="ask" onSubmit={(e) => (e.preventDefault(), ask(question))}>
          <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Which contracts renew by themselves?" aria-label="Ask all your contracts" maxLength={400} />
          <button className="btn btn-brand" disabled={busy || question.trim().length < 3 || !rows?.length}>{busy ? 'Reading…' : 'Ask them all'}</button>
        </form>
        {!answer && !!rows?.length && <div className="starters">{['Which contracts renew by themselves?', 'When am I paid?', 'Who can leave without notice?'].map((q) => <button key={q} className="btn" disabled={busy} onClick={() => ask(q)}>{q}</button>)}</div>}
        {error && <p className="error" role="alert">{error}</p>}
        {answer && (
          <>
            <p>{answer.answer}</p>
            {answer.hits.map((h) => <Link key={h.id + h.quote} href={`/dashboard/contracts/${h.id}`} className="quote" style={{ textDecoration: 'none' }}><strong>{h.name}</strong><br />{h.quote}</Link>)}
          </>
        )}
      </div>
      {rows?.length === 0 && <p className="empty">Nothing here yet. <Link href="/dashboard">Add your first contract</Link>.</p>}
      {!!rows?.length && (
        <table className="table">
          <thead><tr><th>Contract</th><th>With</th><th>Result</th><th>Next date</th><th>Status</th><th><span className="soft">Delete</span></th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const next = r.dates.find((d) => daysUntil(d.date) >= 0);
              return (
                <tr key={r.id}>
                  <td><span className="with-scan"><Scan map={r.map ?? ''} size={38} /><Link href={`/dashboard/contracts/${r.id}`}>{r.name}</Link></span></td>
                  <td>{r.party}</td>
                  <td><span className={`pill pill-${level(r)}`}>{r.count ? `${r.count} to check` : 'Fine'}</span></td>
                  <td>{next ? showDate(next.date) : 'None'}</td>
                  <td>{STAGE[r.stage]}</td>
                  <td><button className="btn" onClick={() => remove(r)} aria-label={`Delete ${r.name}`}>Delete</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Shell>
  );
}
