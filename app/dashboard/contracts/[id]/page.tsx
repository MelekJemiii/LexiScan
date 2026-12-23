'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ContractReview, { type ReviewActions } from '../../../components/ContractReview';
import type { Analysis } from '@/lib/analyzer';
import type { Rewrite } from '@/lib/assistant';

interface Data {
  contract: { id: string; fileName: string; text: string; rewrites: Rewrite[] };
  analysis: Analysis;
  ai: boolean;
}

export default function ContractPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/contracts/${id}`)
      .then(async (res) => (res.ok ? setData(await res.json()) : setError((await res.json()).error)))
      .catch(() => setError('No connection. Check your network and try again.'));
  }, [id]);

  const actions = useMemo<ReviewActions>(() => {
    const call = async (body: object) => {
      const res = await fetch(`/api/contracts/${id}/assistant`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const answer = await res.json();
      if (!res.ok) throw new Error(answer.error);
      return answer;
    };
    return {
      ask: (question) => call({ task: 'ask', question }),
      email: (findings, missing) => call({ task: 'email', findings, missing }),
      rewrite: data?.ai ? async () => (await call({ task: 'rewrite' })).rewrites : undefined,
    };
  }, [id, data?.ai]);

  if (error) return <div className="page-head"><h1>{error}</h1><Link href="/dashboard" className="btn">All contracts</Link></div>;
  if (!data) return <p className="empty">Opening the contract…</p>;
  return (
    <>
      <div className="page-head">
        <h1>{data.contract.fileName}</h1>
        <Link href="/dashboard" className="btn">All contracts</Link>
        <a href={`/api/contracts/${id}/export`} className="btn">Download report</a>
      </div>
      <ContractReview text={data.contract.text} analysis={data.analysis} actions={actions} savedRewrites={data.contract.rewrites} />
    </>
  );
}
