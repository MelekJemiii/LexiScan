'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

interface Contract {
  _id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  status: 'uploaded' | 'processing' | 'analyzed' | 'error';
  analysisResult?: { score: 'Low' | 'Medium' | 'High'; summary: string; risks: string[] };
  createdAt: string;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function ScoreBadge({ score }: { score: 'Low' | 'Medium' | 'High' }) {
  const cls = { Low: 'badge-low', Medium: 'badge-medium', High: 'badge-high' }[score];
  const dot = { Low: 'var(--green)', Medium: 'var(--yellow)', High: 'var(--red)' }[score];
  return (
    <span className={`badge ${cls}`}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: dot, display: 'inline-block' }}></span>
      {score} Risk
    </span>
  );
}

function StatusPill({ status }: { status: Contract['status'] }) {
  const styles: Record<string, { bg: string; color: string; label: string }> = {
    uploaded: { bg: 'rgba(139,139,139,0.1)', color: 'var(--text-muted)', label: 'Uploaded' },
    processing: { bg: 'rgba(61,139,255,0.1)', color: 'var(--accent)', label: 'Processing…' },
    analyzed: { bg: 'rgba(34,197,94,0.1)', color: 'var(--green)', label: 'Analyzed' },
    error: { bg: 'rgba(239,68,68,0.1)', color: 'var(--red)', label: 'Error' },
  };
  const s = styles[status];
  return (
    <span style={{ padding: '3px 10px', borderRadius: 100, fontSize: 12, fontWeight: 500, background: s.bg, color: s.color }}>
      {s.label}
    </span>
  );
}

export default function DashboardPage() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchContracts = useCallback(async () => {
    try {
      const res = await fetch('/api/contracts');
      if (res.ok) {
        const { contracts } = await res.json();
        setContracts(contracts);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchContracts(); }, [fetchContracts]);

  const deleteContract = async (id: string) => {
    if (!confirm('Delete this contract?')) return;
    setDeleting(id);
    try {
      await fetch(`/api/contracts/${id}`, { method: 'DELETE' });
      setContracts(prev => prev.filter(c => c._id !== id));
    } finally {
      setDeleting(null);
    }
  };

  const stats = {
    total: contracts.length,
    analyzed: contracts.filter(c => c.status === 'analyzed').length,
    high: contracts.filter(c => c.analysisResult?.score === 'High').length,
    medium: contracts.filter(c => c.analysisResult?.score === 'Medium').length,
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: 1000 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 6 }}>Contract Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>Manage and review your analyzed contracts</p>
        </div>
        <Link href="/dashboard/upload" className="btn btn-primary">
          ↑ Upload Contract
        </Link>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 32 }}>
        {[
          { label: 'Total Contracts', value: stats.total, color: 'var(--text-primary)' },
          { label: 'Analyzed', value: stats.analyzed, color: 'var(--green)' },
          { label: 'High Risk', value: stats.high, color: 'var(--red)' },
          { label: 'Medium Risk', value: stats.medium, color: 'var(--yellow)' },
        ].map((s) => (
          <div key={s.label} className="card" style={{ padding: '20px 24px' }}>
            <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'Syne', color: s.color, lineHeight: 1 }}>{s.value}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Contracts list */}
      <div className="card">
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Recent Contracts</h2>
          <button onClick={fetchContracts} className="btn btn-ghost" style={{ fontSize: 12 }}>↻ Refresh</button>
        </div>

        {loading ? (
          <div style={{ padding: 40 }}>
            {[1, 2, 3].map(i => (
              <div key={i} className="skeleton" style={{ height: 60, marginBottom: 12 }}></div>
            ))}
          </div>
        ) : contracts.length === 0 ? (
          <div style={{ padding: '80px 40px', textAlign: 'center' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📄</div>
            <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>No contracts yet</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24, fontSize: 14 }}>Upload your first contract to get started with AI risk analysis.</p>
            <Link href="/dashboard/upload" className="btn btn-primary">Upload Your First Contract</Link>
          </div>
        ) : (
          <div>
            {contracts.map((contract, idx) => (
              <div key={contract._id} className="animate-in" style={{ animationDelay: `${idx * 40}ms`, padding: '16px 24px', borderBottom: idx < contracts.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', alignItems: 'center', gap: 16, transition: 'background 0.15s' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-card-hover)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                {/* File icon */}
                <div style={{ width: 38, height: 38, borderRadius: 8, background: 'var(--bg-input)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>
                  {contract.fileType === 'application/pdf' ? '📄' : '🖼'}
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                    <span style={{ fontWeight: 500, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{contract.fileName}</span>
                    <StatusPill status={contract.status} />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {formatSize(contract.fileSize)} · {formatDate(contract.createdAt)}
                    {contract.analysisResult && ` · ${contract.analysisResult.risks.length} risks detected`}
                  </div>
                </div>

                {/* Score */}
                {contract.analysisResult && (
                  <ScoreBadge score={contract.analysisResult.score} />
                )}

                {/* Actions */}
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  {contract.status === 'analyzed' && (
                    <Link href={`/dashboard/contracts/${contract._id}`} className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: 13 }}>
                      View →
                    </Link>
                  )}
                  {contract.status === 'uploaded' && (
                    <Link href={`/dashboard/contracts/${contract._id}`} className="btn btn-primary" style={{ padding: '6px 14px', fontSize: 13 }}>
                      Analyze
                    </Link>
                  )}
                  <button
                    onClick={() => deleteContract(contract._id)}
                    disabled={deleting === contract._id}
                    className="btn btn-danger"
                    style={{ padding: '6px 12px', fontSize: 13 }}
                  >
                    {deleting === contract._id ? <span className="spinner" style={{ width: 14, height: 14 }}></span> : '✕'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}