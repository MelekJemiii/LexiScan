'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, level, message, type Row } from '@/lib/client';
import { daysUntil, showDate } from '@/lib/dates';
import type { Stage } from '@/models/Contract';
import { Shell } from '../components/Nav';
import Scan from '../components/Scan';
import { useToast } from '../components/Toast';
import Upload from '../components/Upload';

const LANES: [Stage, string][] = [['check', 'To check'], ['negotiating', 'Negotiating'], ['ready', 'Ready to sign'], ['signed', 'Signed']];

export default function HomePage() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [error, setError] = useState('');
  useEffect(() => void api<{ contracts: Row[] }>('/api/contracts').then((d) => setRows(d.contracts), (e) => setError(message(e))), []);

  const move = async (id: string, stage: Stage) => {
    const before = rows!;
    if (before.find((r) => r.id === id)?.stage === stage) return;
    setRows(before.map((r) => (r.id === id ? { ...r, stage } : r)));
    try {
      await api(`/api/contracts/${id}`, 'PATCH', { stage });
    } catch (e) {
      setRows(before);
      toast(message(e));
    }
  };
  const next = rows?.flatMap((r) => r.dates.map((d) => ({ ...d, row: r }))).filter((d) => daysUntil(d.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0];

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1>Your contracts</h1>
          {!!rows?.length && <p>{rows.filter((r) => r.stage !== 'signed' && r.count > 0).length} of {rows.length} still have something to check.</p>}
        </div>
      </div>
      <div className="head-cards">
        <Upload />
        {next && (
          <Link href="/dashboard/dates" className={`next next-${daysUntil(next.date) < 45 ? 'soon' : 'later'}`}>
            <b>{daysUntil(next.date)}<small>{daysUntil(next.date) === 1 ? 'day' : 'days'}</small></b>
            <span><strong>{next.label}</strong><br />{next.row.name}, {showDate(next.date)}</span>
          </Link>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {rows?.length === 0 && <p className="empty">Nothing here yet. Add a contract above, or <Link href="/templates">start from a template</Link>. Only you can see them.</p>}
      {!!rows?.length && (
        <div className="board">
          {LANES.map(([stage, label]) => {
            const cards = rows.filter((r) => r.stage === stage);
            return (
              <section key={stage} className="lane" data-over={over === stage} onDragOver={(e) => (e.preventDefault(), setOver(stage))} onDragLeave={() => setOver(null)} onDrop={(e) => (setOver(null), move(e.dataTransfer.getData('text/plain'), stage))}>
                <h2>{label} <span className="soft">{cards.length}</span></h2>
                {cards.map((r) => (
                  <article key={r.id} className="card tile" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', r.id)}>
                    <div className="tile-top">
                      <Scan map={r.map ?? ''} />
                      <div><Link href={`/dashboard/contracts/${r.id}`} draggable={false}>{r.name}</Link>{r.party && <><br /><span className="soft">{r.party}</span></>}</div>
                    </div>
                    <span className="row">
                      <span className={`pill pill-${level(r)}`}>{r.count ? `${r.count} to check` : 'Nothing to check'}</span>
                      {r.version > 1 && <span className="pill">Version {r.version}</span>}
                    </span>
                    <select className="input" aria-label={`Move ${r.name}`} value={r.stage} onChange={(e) => move(r.id, e.target.value as Stage)}>
                      {LANES.map(([s, l]) => <option key={s} value={s}>{l}</option>)}
                    </select>
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
