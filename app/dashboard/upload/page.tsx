'use client';
import { useState, useRef, DragEvent, ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';

type UploadStep = 'idle' | 'uploading' | 'success' | 'error';

export default function UploadPage() {
  const [step, setStep] = useState<UploadStep>('idle');
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [uploadedId, setUploadedId] = useState('');
  const [fileName, setFileName] = useState('');
  const [autoAnalyze, setAutoAnalyze] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const handleFile = async (file: File) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Invalid file type. Please upload a PDF or image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File is too large. Maximum size is 10MB.');
      return;
    }

    setError('');
    setFileName(file.name);
    setStep('uploading');
    setProgress(20);

    const formData = new FormData();
    formData.append('file', file);

    try {
      setProgress(50);
      const res = await fetch('/api/contracts/upload', { method: 'POST', body: formData });
      setProgress(80);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Upload failed');
        setStep('error');
        return;
      }

      setUploadedId(data.contract.id);
      setProgress(100);
      setStep('success');

      if (autoAnalyze) {
        router.push(`/dashboard/contracts/${data.contract.id}?analyze=true`);
      }
    } catch {
      setError('Upload failed. Please check your connection and try again.');
      setStep('error');
    }
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div style={{ padding: '32px 40px', maxWidth: 700 }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 6 }}>Upload Contract</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
          Upload a contract as PDF or image. We will extract the text and run AI analysis.
        </p>
      </div>

      {/* Upload zone */}
      {step === 'idle' || step === 'error' ? (
        <>
          <div
            className={`upload-zone${dragging ? ' dragging' : ''}`}
            style={{ padding: '60px 40px', textAlign: 'center', marginBottom: 16 }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
          >
            <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={onFileChange} style={{ display: 'none' }} />
            <div style={{ fontSize: 48, marginBottom: 16 }}>
              {dragging ? '📂' : '📄'}
            </div>
            <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
              {dragging ? 'Release to upload' : 'Drag & drop your contract here'}
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 20 }}>
              or click to browse files
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              {['PDF', 'PNG', 'JPG', 'WebP'].map(fmt => (
                <span key={fmt} style={{ padding: '4px 10px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12, color: 'var(--text-muted)' }}>{fmt}</span>
              ))}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 12 }}>Maximum file size: 10MB</p>
          </div>

          {error && (
            <div style={{ padding: '12px 16px', background: 'var(--red-bg)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, color: 'var(--red)', fontSize: 14, marginBottom: 16 }}>
              {error}
            </div>
          )}

          {/* Options */}
          <div className="card" style={{ padding: '20px 24px', marginBottom: 16 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
              <div
                onClick={() => setAutoAnalyze(!autoAnalyze)}
                style={{
                  width: 40, height: 22, borderRadius: 11, transition: 'background 0.2s',
                  background: autoAnalyze ? 'var(--accent)' : 'var(--border)',
                  position: 'relative', flexShrink: 0, cursor: 'pointer',
                }}
              >
                <div style={{
                  position: 'absolute', top: 3, left: autoAnalyze ? 21 : 3,
                  width: 16, height: 16, borderRadius: '50%', background: 'white', transition: 'left 0.2s',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                }}></div>
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>Auto-analyze after upload</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Jump straight to the analysis view when upload completes</div>
              </div>
            </label>
          </div>

          {/* Tips */}
          <div className="card" style={{ padding: '20px 24px' }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 14, color: 'var(--text-secondary)' }}>Tips for best results</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                'Use high-quality scans (300+ DPI) for image files',
                'Make sure text is clearly readable and not rotated',
                'Machine-readable PDFs give the best extraction results',
                'Contracts under 5,000 words get the most accurate analysis',
              ].map((tip, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, fontSize: 13, color: 'var(--text-secondary)' }}>
                  <span style={{ color: 'var(--accent)', flexShrink: 0 }}>✓</span>
                  {tip}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : step === 'uploading' ? (
        <div className="card animate-in" style={{ padding: '60px 40px', textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 20 }}>⏳</div>
          <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Uploading & extracting text…</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 32 }}>{fileName}</p>
          {/* Progress bar */}
          <div style={{ background: 'var(--border)', borderRadius: 4, height: 4, overflow: 'hidden', maxWidth: 300, margin: '0 auto' }}>
            <div style={{ height: '100%', background: 'var(--accent)', borderRadius: 4, width: `${progress}%`, transition: 'width 0.5s ease' }}></div>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 12 }}>OCR extraction may take up to 30 seconds for images</p>
        </div>
      ) : step === 'success' ? (
        <div className="card animate-in" style={{ padding: '60px 40px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--green-bg)', border: '1px solid rgba(34,197,94,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, margin: '0 auto 20px' }}>✓</div>
          <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Upload successful!</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 32 }}>{fileName} has been uploaded and text extracted.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            <a href={`/dashboard/contracts/${uploadedId}`} className="btn btn-primary">Analyze Now →</a>
            <a href="/dashboard/upload" className="btn btn-secondary" onClick={() => setStep('idle')}>Upload Another</a>
          </div>
        </div>
      ) : null}
    </div>
  );
}