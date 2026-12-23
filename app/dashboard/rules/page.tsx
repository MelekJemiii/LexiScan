'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, message } from '@/lib/client';
import { Shell } from '../../components/Nav';
import { useToast } from '../../components/Toast';

interface RuleRow {
  id: string;
  title: string;
  hint: string;
  on: boolean;
  broken: { id: string; name: string }[];
}

export default function RulesPage() {
  const toast = useToast();
  const [data, setData] = useState<{ total: number; rules: RuleRow[] } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => void api<{ total: number; rules: RuleRow[] }>('/api/rules').then(setData, (e) => setError(message(e))), []);

  const toggle = async (id: string) => {
    const before = data!;
    const rules = before.rules.map((r) => (r.id === id ? { ...r, on: !r.on } : r));
    setData({ ...before, rules });
    try {
      await api('/api/rules', 'PUT', { rules: rules.filter((r) => r.on).map((r) => r.id) });
    } catch (e) {
      setData(before);
      toast(message(e));
    }
  };

  return (
    <Shell>
      <div className="page-head"><div><h1>Your rules, checked every time</h1><p>Turn on what matters to you. Every contract is checked against these rules, the old ones too.</p></div></div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="rules">{data?.rules.map((r) => (
        <label key={r.id} className="switch" data-state={!r.on ? 'off' : r.broken.length ? 'broken' : 'kept'}>
          <span>
            <strong>{r.title}</strong><br />
            <span className="soft">
              {!r.on ? r.hint : !data.total ? 'No contract to check yet.' : !r.broken.length ? 'Respected by all your contracts.' : <>Broken by {r.broken.slice(0, 3).map((b, i) => <span key={b.id}>{i > 0 && ', '}<Link href={`/dashboard/contracts/${b.id}`}>{b.name}</Link></span>)}{r.broken.length > 3 && ` and ${r.broken.length - 3} more`}</>}
            </span>
          </span>
          <input type="checkbox" role="switch" checked={r.on} onChange={() => toggle(r.id)} />
        </label>
      ))}</div>
    </Shell>
  );
}
