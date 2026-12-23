'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, message, type Row } from '@/lib/client';
import { daysUntil, toIcs, type ContractDate } from '@/lib/dates';
import { save } from '@/lib/word';
import Icon from '../../components/Icon';
import { Shell } from '../../components/Nav';
import Year from '../../components/Year';
import { useToast } from '../../components/Toast';

const left = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 0 ? 'Past' : n < 61 ? `${n} days` : `${Math.round(n / 30.4)} months`);

export default function DatesPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [past, setPast] = useState(false);
  useEffect(() => void api<{ contracts: Row[] }>('/api/contracts').then((d) => setRows(d.contracts), (e) => setError(message(e))), []);

  const all = (rows ?? []).flatMap((r) => r.dates.map((d) => ({ ...d, row: r, days: daysUntil(d.date) }))).sort((a, b) => a.date.localeCompare(b.date));
  const shown = all.filter((d) => (past ? d.days < 0 : d.days >= 0));

  const change = async (row: Row, dates: ContractDate[]) => {
    try {
      await api(`/api/contracts/${row.id}`, 'PATCH', { dates });
      setRows((rs) => rs!.map((r) => (r.id === row.id ? { ...r, dates } : r)));
    } catch (e) {
      toast(message(e));
    }
  };
  const add = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const { contract, label, date } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const row = rows!.find((r) => r.id === contract)!;
    change(row, [...row.dates, { id: `own-${Date.now()}`, label: label.trim(), date }]).then(() => form.reset());
  };

  return (
    <Shell>
      <div className="page-head">
        <div><h1>Never renew by accident</h1><p>LexiScan reads these dates in your contracts and works out the last day to stop them. Check them against the original.</p></div>
        <button className="btn btn-brand push" disabled={!all.some((d) => d.days >= 0)} onClick={() => save(new Blob([toIcs(all.filter((d) => d.days >= 0).map((d) => ({ ...d, contract: d.row.name, key: `${d.row.id}-${d.id}` })))], { type: 'text/calendar' }), 'contract-dates.ics')}>
          <Icon name="cal" /> Add to my calendar
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <Year dates={all} />
      <div className="row" style={{ marginBottom: 16 }}>
        <button className={`btn ${past ? '' : 'btn-dark'}`} aria-pressed={!past} onClick={() => setPast(false)}>Coming up</button>
        <button className={`btn ${past ? 'btn-dark' : ''}`} aria-pressed={past} onClick={() => setPast(true)}>Past</button>
      </div>
      <div className="dates-split">
      <div className="dates">
        {rows && !shown.length && <p className="empty">{past ? 'No past dates.' : 'No date is coming up. Dates appear here when LexiScan finds them in a contract, or when you add one.'}</p>}
        {shown.map((d) => (
          <div key={d.row.id + d.id} className="card date">
            <time dateTime={d.date}>{Number(d.date.slice(8))}<small>{new Date(d.date).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' })}</small></time>
            <div><strong>{d.label}</strong><br /><Link href={`/dashboard/contracts/${d.row.id}`} className="soft">{d.row.name}</Link></div>
            <span className={`pill ${d.days < 0 ? '' : d.days < 15 ? 'pill-high' : d.days < 45 ? 'pill-medium' : 'pill-low'}`}>{left(d.days)}</span>
            <button className="btn btn-quiet" aria-label={`Remove ${d.label}, ${d.row.name}`} onClick={() => change(d.row, d.row.dates.filter((x) => x.id !== d.id))}><Icon name="x" size={17} /></button>
          </div>
        ))}
      </div>
      {!!rows?.length && (
        <form className="card pane" style={{ padding: 24 }} onSubmit={add}>
          <h2>Add a date yourself</h2>
          <label className="field">Contract<select className="input" name="contract" required>{rows.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label className="field">What happens<input className="input" name="label" required maxLength={80} placeholder="Last day to stop it" /></label>
          <label className="field">Date<input className="input" name="date" type="date" required /></label>
          <button className="btn btn-dark" style={{ justifySelf: 'start' }}>Add</button>
        </form>
      )}
      </div>
    </Shell>
  );
}
