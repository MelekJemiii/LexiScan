'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { Analysis } from '@/lib/analyzer';
import type { Rewrite } from '@/lib/assistant';
import { api, message } from '@/lib/client';
import type { Change } from '@/lib/versions';
import type { Stage } from '@/models/Contract';
import ContractReview, { type Note, type ReviewActions } from '../../../components/ContractReview';
import Icon from '../../../components/Icon';
import Nav, { Shell } from '../../../components/Nav';
import { useToast } from '../../../components/Toast';
import { ACCEPT } from '../../../components/Upload';

interface Data {
  contract: { id: string; fileName: string; text: string; rewrites: Rewrite[]; accepted: Record<string, string>; stage: Stage; comments: Note[]; shareUntil: string | null; opened?: { count: number; last: string | null }; share: string | null; version: number };
  changes: Change[] | null;
  broken: { id: string; title: string; proof: string }[];
  analysis: Analysis;
  ai: boolean;
}

export default function ContractPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const url = `/api/contracts/${id}`;

  const load = useCallback(() => api<Data>(url).then(setData, (e) => setError(message(e))), [url]);
  useEffect(() => void load(), [load]);

  const patch = async (body: object) => {
    try {
      const { share, shareUntil, stage } = await api<{ share: string | null; shareUntil: string | null; stage: Stage }>(url, 'PATCH', body);
      setData((d) => d && { ...d, contract: { ...d.contract, share, shareUntil, stage } });
      return share;
    } catch (e) {
      toast(message(e));
    }
  };
  const link = (token: string) => `${location.origin}/s/${token}`;
  const share = async () => {
    const token = data!.contract.share ?? (await patch({ share: true }));
    if (!token) return;
    setSharing(true);
    navigator.clipboard?.writeText(link(token)).then(() => toast('Link copied'), () => {});
  };
  const newVersion = async (file?: File) => {
    if (!file) return;
    setReading(true);
    const body = new FormData();
    body.append('file', file);
    try {
      await api(`${url}/versions`, 'POST', body);
      setData(null);
      await load();
    } catch (e) {
      toast(message(e));
    }
    setReading(false);
  };

  const ai = data?.ai;
  const actions = useMemo<ReviewActions>(() => {
    const call = <T,>(body: object) => api<T>(`${url}/assistant`, 'POST', body);
    return {
      ask: (question) => call({ task: 'ask', question }),
      email: (findings, missing, tone, wording) => call({ task: 'email', findings, missing, tone, wording }),
      accept: (accepted) => void api(url, 'PATCH', { accepted }).catch((e) => toast(message(e))),
      comment: (clause, text) => api<Note>(`${url}/comments`, 'POST', { clause, text }),
      ...(ai && {
        rewrite: async () => (await call<{ rewrites: Rewrite[] }>({ task: 'rewrite' })).rewrites,
        adjust: async (clause, current, strength) => (await call<{ wording: string }>({ task: 'adjust', clause, current, strength })).wording,
      }),
    };
  }, [url, ai, toast]);

  if (error) return <Shell><div className="page-head"><h1>{error}</h1><Link href="/dashboard" className="btn">All contracts</Link></div></Shell>;
  if (!data) return <Shell><p className="empty">Opening the contract…</p></Shell>;
  const { contract } = data;
  return (
    <main>
      <ContractReview
        key={contract.version}
        name={contract.fileName}
        text={contract.text}
        analysis={data.analysis}
        actions={actions}
        side={<Nav />}
        rewrites={contract.rewrites}
        accepted={contract.accepted}
        comments={contract.comments}
        changes={data.changes}
        broken={data.broken}
        tools={
          <>
            {contract.version > 1 && <span className="pill">Version {contract.version}</span>}
            <select className="input" style={{ width: 'auto', minHeight: 44 }} aria-label="Status" value={contract.stage} onChange={(e) => patch({ stage: e.target.value })}>
              <option value="check">To check</option><option value="negotiating">Negotiating</option><option value="ready">Ready to sign</option><option value="signed">Signed</option>
            </select>
            <label className="btn" style={{ position: 'relative' }}>{reading ? 'Reading…' : 'New version'}<input type="file" accept={ACCEPT} disabled={reading} onChange={(e) => newVersion(e.target.files?.[0])} style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} /></label>
            <a href={`${url}/export`} className="btn"><Icon name="save" /> Report</a>
            <button className="btn" onClick={share}><Icon name="link" /> Share</button>
          </>
        }
      />
      {sharing && contract.share && (
        <div className="toasts" style={{ bottom: 80 }}>
          <div className="card pane" style={{ width: 'min(420px, calc(100vw - 40px))', padding: 22 }} role="dialog" aria-label="Sharing link">
            <strong>Anyone with this link can read this contract and comment on it.</strong>
            <p className="soft">{contract.shareUntil ? `It closes by itself on ${new Date(contract.shareUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. ` : ''}{contract.opened?.count ? `Opened ${contract.opened.count} ${contract.opened.count === 1 ? 'time' : 'times'}, last on ${new Date(contract.opened.last!).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.` : 'Nobody has opened it yet.'}</p>
            <input className="input" readOnly value={link(contract.share)} aria-label="Sharing link" onFocus={(e) => e.target.select()} />
            <div className="row">
              <button className="btn btn-dark" onClick={() => setSharing(false)}>Done</button>
              <button className="btn" onClick={async () => (await patch({ share: false }), setSharing(false), toast('The link is closed'))}>Close the link</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
