'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from '../components/Toast';

interface Row {
  _id: string;
  fileName: string;
  score: 'Low' | 'Medium' | 'High' | null;
  findingCount: number;
  createdAt: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [uploading, setUploading] = useState('');
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/contracts');
    if (res.status === 401) return router.push('/login');
    setRows((await res.json()).contracts ?? []);
  }, [router]);
  useEffect(() => void load(), [load]);

  const upload = async (file?: File) => {
    if (!file || uploading) return;
    setError('');
    setUploading(file.name);
    const body = new FormData();
    body.append('file', file);
    try {
      const res = await fetch('/api/contracts', { method: 'POST', body });
      const data = await res.json();
      if (res.ok) return router.push(`/dashboard/contracts/${data.id}`);
      setError(data.error);
    } catch {
      setError('No connection. Check your network and try again.');
    }
    setUploading('');
  };

  const remove = async (row: Row) => {
    if (!confirm(`Delete "${row.fileName}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/contracts/${row._id}`, { method: 'DELETE' });
    toast(res.ok ? 'Contract deleted' : 'It could not be deleted. Try again.');
    load();
  };

  return (
    <>
      <div className="page-head"><h1>Your contracts</h1></div>
      <label className="drop" data-over={over} onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)} onDrop={(e) => (e.preventDefault(), setOver(false), upload(e.dataTransfer.files[0]))}>
        <input type="file" accept=".pdf,image/png,image/jpeg,image/webp" disabled={!!uploading} onChange={(e) => upload(e.target.files?.[0])} />
        <strong>{uploading ? `Reading ${uploading}…` : 'Drop a contract here, or choose a file'}</strong>
        <span>{uploading ? 'Scans take a little longer.' : 'PDF, or a photo of the pages. Up to 10 MB.'}</span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {rows?.length === 0 && <p className="empty">Nothing here yet. Your contracts will be listed here, and only you can see them.</p>}
      {!!rows?.length && (
        <ul className="files">
          {rows.map((row) => (
            <li key={row._id}>
              <Link href={`/dashboard/contracts/${row._id}`}>
                <strong>{row.fileName}</strong>
                <small>{new Date(row.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
                {row.score && <span className={`risk risk-${row.score}`}>{row.findingCount} clauses to check</span>}
              </Link>
              <button className="btn btn-small" onClick={() => remove(row)} aria-label={`Delete ${row.fileName}`}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
