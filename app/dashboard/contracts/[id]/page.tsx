'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import RiskGauge from '../../../components/RiskGauge';
import { useToast } from '../../../components/Toast';

interface AnalysisResult {
  summary: string;
  risks: string[];
  score: 'Low' | 'Medium' | 'High';
  suggestions: string[];
  evidence?: { risk: string; excerpt: string }[];
  analyzedAt: string;
}

interface Contract {
  _id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  extractedText: string;
  status: 'uploaded' | 'processing' | 'analyzed' | 'error';
  analysisResult: AnalysisResult | null;
  errorMessage?: string;
  createdAt: string;
}

export default function ContractDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params.id as string;
  const shouldAutoAnalyze = searchParams.get('analyze') === 'true';
  const toast = useToast();

  const [contract, setContract] = useState<Contract | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [showText, setShowText] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchContract = useCallback(async () => {
    try {
      const res = await fetch(`/api/contracts/${id}`);
      if (!res.ok) { setError('Contract not found'); return; }
      const { contract } = await res.json();
      setContract(contract);
    } catch {
      setError('Failed to load contract');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const runAnalysis = useCallback(async (force = false) => {
    setAnalyzing(true);
    setError('');
    try {
      const res = await fetch('/api/contracts/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contractId: id, force }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Analysis failed');
        toast(data.error || 'Analysis failed', 'error');
        return;
      }
      toast('Analysis complete!', 'success');
      await fetchContract();
    } catch {
      const msg = 'Analysis failed. Please try again.';
      setError(msg);
      toast(msg, 'error');
    } finally {
      setAnalyzing(false);
    }
  }, [id, fetchContract, toast]);

  useEffect(() => { fetchContract(); }, [fetchContract]);

  useEffect(() => {
    if (shouldAutoAnalyze && contract && contract.status === 'uploaded' && !analyzing) {
      runAnalysis();
    }
  }, [contract, shouldAutoAnalyze, analyzing, runAnalysis]);

  const evidenceFor = (risk: string) => contract?.analysisResult?.evidence?.find((e) => e.risk === risk)?.excerpt;

  const exportPDF = async () => {
    setExporting(true);
    try {
      const res = await fetch(`/api/contracts/${id}/export`);
      if (!res.ok) { toast('Export failed', 'error'); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lexiscan-report-${contract?.fileName || id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Report downloaded!', 'success');
    } catch {
      toast('Export failed', 'error');
    } finally {
      setExporting(false);
    }
  };

  const copyText = () => {
    if (contract?.extractedText) {
      navigator.clipboard.writeText(contract.extractedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast('Text copied to clipboard', 'success');
    }
  };

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const fmtSize = (b: number) =>
    b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`;

  if (loading) {
    return (
      <div style={{ padding: '32px 40px' }}>
        {[240, 140, 320, 260].map((w, i) => (
          <div key={i} className="skeleton" style={{ height: i === 0 ? 36 : i === 2 ? 200 : 80, width: i === 0 ? w : '100%', marginBottom: 20 }} />
        ))}
      </div>
    );
  }

  if (error && !contract) {
    return (
      <div style={{ padding: '80px 40px', textAlign: 'center' }}>
        <div style={{ fontSize: 52, marginBottom: 16 }}>⚠️</div>
        <h2 style={{ fontSize: 20, marginBottom: 8 }}>{error}</h2>
        <Link href="/dashboard" className="btn btn-secondary" style={{ marginTop: 16 }}>← Back to Dashboard</Link>
      </div>
    );
  }
  if (!contract) return null;

  return (
    <div style={{ padding: '32px 40px', maxWidth: 920 }}>
      {/* Breadcrumb */}
      <Link href="/dashboard" style={{ color: 'var(--text-muted)', fontSize: 13, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 22 }}>
        ← Dashboard
      </Link>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20, marginBottom: 28, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 22, lineHeight: 1 }}>{contract.fileType === 'application/pdf' ? '📄' : '🖼'}</span>
            <h1 style={{ fontSize: 22, fontWeight: 700, wordBreak: 'break-word' }}>{contract.fileName}</h1>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            {fmtSize(contract.fileSize)} · Uploaded {fmt(contract.createdAt)}
            {contract.extractedText && ` · ${contract.extractedText.length.toLocaleString()} chars extracted`}
          </p>
        </div>
        {contract.status === 'analyzed' && (
          <div style={{ display: 'flex', gap: 10, flexShrink: 0, flexWrap: 'wrap' }}>
            <button onClick={exportPDF} disabled={exporting} className="btn btn-secondary" style={{ fontSize: 13 }}>
              {exporting ? <><span className="spinner" style={{ width: 14, height: 14 }} /> Exporting…</> : '⬇ PDF Report'}
            </button>
            <button onClick={() => runAnalysis(true)} disabled={analyzing} className="btn btn-ghost" style={{ fontSize: 13 }}>
              ↻ Re-analyze
            </button>
          </div>
        )}
      </div>

      {/* Error banner */}
      {error && (
        <div style={{ padding: '12px 16px', background: 'var(--red-bg)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, color: 'var(--red)', fontSize: 14, marginBottom: 20 }}>
          {error}
        </div>
      )}

      {/* === STATES === */}

      {/* Ready to analyze */}
      {(contract.status === 'uploaded' || contract.status === 'error') && !analyzing && (
        <div className="card animate-in" style={{ padding: '48px 40px', textAlign: 'center', borderStyle: contract.status === 'error' ? 'solid' : 'dashed', borderColor: contract.status === 'error' ? 'rgba(239,68,68,0.3)' : undefined }}>
          <div style={{ fontSize: 44, marginBottom: 16 }}>{contract.status === 'error' ? '❌' : '🧠'}</div>
          <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
            {contract.status === 'error' ? 'Previous analysis failed' : 'Ready for analysis'}
          </h2>
          {contract.errorMessage && (
            <p style={{ color: 'var(--red)', fontSize: 13, marginBottom: 16 }}>{contract.errorMessage}</p>
          )}
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 28 }}>
            {contract.extractedText
              ? `${contract.extractedText.length.toLocaleString()} characters of text are ready to be analyzed by AI.`
              : 'Click below to start the AI analysis pipeline.'}
          </p>
          <button onClick={() => runAnalysis()} className="btn btn-primary" style={{ padding: '12px 32px', fontSize: 15 }}>
            {contract.status === 'error' ? 'Retry Analysis' : 'Run AI Analysis →'}
          </button>
        </div>
      )}

      {/* Processing */}
      {analyzing && (
        <div className="card animate-in" style={{ padding: '64px 40px', textAlign: 'center' }}>
          <div style={{ width: 60, height: 60, margin: '0 auto 28px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 10 }}>Analyzing your contract…</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 360, margin: '16px auto 0', textAlign: 'left' }}>
            {['Extracting clauses', 'Running AI summarization', 'Detecting risk patterns', 'Generating recommendations'].map((step, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--text-secondary)' }}>
                <span style={{ width: 18, height: 18, borderRadius: '50%', border: '2px solid var(--accent)', borderTopColor: 'transparent', display: 'inline-block', animation: `spin ${0.8 + i * 0.1}s linear infinite`, flexShrink: 0 }} />
                {step}
              </div>
            ))}
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 24 }}>Typically completes in 10–30 seconds</p>
        </div>
      )}

      {/* Analysis Results */}
      {contract.status === 'analyzed' && contract.analysisResult && !analyzing && (
        <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

          {/* Gauge */}
          <RiskGauge score={contract.analysisResult.score} riskCount={contract.analysisResult.risks.length} />

          {/* Summary */}
          <div className="card" style={{ padding: '24px 28px' }}>
            <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 18 }}>📋</span> Plain-English Summary
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.8 }}>
              {contract.analysisResult.summary}
            </p>
          </div>

          {/* Risks */}
          <div className="card" style={{ padding: '24px 28px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h2 style={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 18 }}>⚠️</span> Detected Risks
              </h2>
              <span style={{
                fontSize: 12, padding: '3px 10px', borderRadius: 100, fontWeight: 600,
                background: contract.analysisResult.risks.length > 0 ? 'var(--red-bg)' : 'var(--green-bg)',
                color: contract.analysisResult.risks.length > 0 ? 'var(--red)' : 'var(--green)',
              }}>
                {contract.analysisResult.risks.length} found
              </span>
            </div>
            {contract.analysisResult.risks.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--green)', fontSize: 14, background: 'var(--green-bg)', borderRadius: 8 }}>
                ✓ No significant risks detected in this contract.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {contract.analysisResult.risks.map((risk, i) => (
                  <div key={i} className="risk-item animate-in" style={{ animationDelay: `${i * 50}ms` }}>
                    <div>
                      {risk}
                      {evidenceFor(risk) && (
                        <q style={{ display: 'block', marginTop: 6, color: 'var(--text-secondary)', fontSize: 13, fontStyle: 'italic', lineHeight: 1.6 }}>
                          {evidenceFor(risk)}
                        </q>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Suggestions */}
          <div className="card" style={{ padding: '24px 28px' }}>
            <h2 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 18 }}>💡</span> Recommendations
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {contract.analysisResult.suggestions.map((sug, i) => (
                <div key={i} className="suggestion-item animate-in" style={{ animationDelay: `${i * 40}ms` }}>
                  {sug}
                </div>
              ))}
            </div>
          </div>

          {/* Extracted Text */}
          {contract.extractedText && (
            <div className="card" style={{ padding: '24px 28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: showText ? 16 : 0 }}>
                <h2 style={{ fontSize: 15, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 18 }}>📝</span> Extracted Text
                  <span style={{ fontSize: 12, fontWeight: 400, fontFamily: 'DM Sans', color: 'var(--text-muted)' }}>
                    ({contract.extractedText.length.toLocaleString()} chars)
                  </span>
                </h2>
                <div style={{ display: 'flex', gap: 8 }}>
                  {showText && (
                    <button onClick={copyText} className="btn btn-ghost" style={{ fontSize: 12, padding: '6px 12px' }}>
                      {copied ? '✓ Copied' : 'Copy'}
                    </button>
                  )}
                  <button onClick={() => setShowText(!showText)} className="btn btn-ghost" style={{ fontSize: 12, padding: '6px 12px' }}>
                    {showText ? 'Hide ↑' : 'Show ↓'}
                  </button>
                </div>
              </div>
              {showText && (
                <pre style={{
                  whiteSpace: 'pre-wrap', fontFamily: '"Courier New", monospace', fontSize: 12,
                  color: 'var(--text-muted)', lineHeight: 1.75, maxHeight: 440, overflowY: 'auto',
                  padding: '16px', background: 'var(--bg-input)', borderRadius: 8, border: '1px solid var(--border)',
                }}>
                  {contract.extractedText}
                </pre>
              )}
            </div>
          )}

          <p style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', paddingBottom: 8 }}>
            Analyzed {fmt(contract.analysisResult.analyzedAt)} · LexiScan is not legal advice. Consult a qualified attorney.
          </p>
        </div>
      )}
    </div>
  );
}