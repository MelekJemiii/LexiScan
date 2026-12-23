'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function HomePage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const features = [
    { icon: '📄', title: 'Upload Any Contract', desc: 'PDF or image — our OCR extracts text automatically from any format.' },
    { icon: '🧠', title: 'AI Risk Detection', desc: 'Identifies dangerous clauses: liability, penalties, non-competes, and more.' },
    { icon: '📊', title: 'Risk Score', desc: 'Instant Low / Medium / High scoring so you know what needs attention.' },
    { icon: '💡', title: 'Smart Suggestions', desc: 'Actionable recommendations on how to negotiate or protect yourself.' },
    { icon: '📋', title: 'Plain English Summary', desc: 'Dense legalese translated into clear, readable language.' },
    { icon: '⬇️', title: 'Export PDF Report', desc: 'Download a professional report to share with your team or lawyer.' },
  ];

  return (
    <div className="grid-bg min-h-screen" style={{ opacity: mounted ? 1 : 0, transition: 'opacity 0.4s' }}>
      <nav style={{ borderBottom: '1px solid var(--border)', backdropFilter: 'blur(12px)', background: 'rgba(10,12,16,0.8)', position: 'sticky', top: 0, zIndex: 50 }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, background: 'var(--accent)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, boxShadow: '0 0 16px var(--accent-glow)' }}>⚖</div>
            <span style={{ fontFamily: 'Syne', fontWeight: 700, fontSize: 18 }}>LexiScan</span>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <Link href="/login" className="btn btn-ghost" style={{ fontSize: 14 }}>Sign in</Link>
            <Link href="/register" className="btn btn-primary" style={{ fontSize: 14 }}>Get Started Free</Link>
          </div>
        </div>
      </nav>

      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '100px 24px 80px', textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', background: 'var(--accent-dim)', border: '1px solid rgba(61,139,255,0.2)', borderRadius: 100, marginBottom: 32, fontSize: 13, color: 'var(--accent)' }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', display: 'inline-block' }}></span>
          Free to use · No credit card required
        </div>
        <h1 style={{ fontSize: 'clamp(40px, 6vw, 72px)', fontWeight: 800, lineHeight: 1.05, marginBottom: 24, maxWidth: 800, margin: '0 auto 24px' }}>
          Know what you are signing<br />
          <span style={{ color: 'var(--accent)' }}>before you sign it.</span>
        </h1>
        <p style={{ fontSize: 18, color: 'var(--text-secondary)', maxWidth: 560, margin: '0 auto 48px', lineHeight: 1.7 }}>
          LexiScan uses AI to analyze contracts in seconds. Detect risky clauses, get plain-English summaries, and receive actionable suggestions.
        </p>
        <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/register" className="btn btn-primary" style={{ padding: '14px 28px', fontSize: 15 }}>Analyze a Contract</Link>
          <Link href="/login" className="btn btn-secondary" style={{ padding: '14px 28px', fontSize: 15 }}>Sign in</Link>
        </div>
      </section>

      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '40px 24px 100px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          {features.map((f) => (
            <div key={f.title} className="card" style={{ padding: '24px' }}>
              <div style={{ fontSize: 28, marginBottom: 14 }}>{f.icon}</div>
              <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>{f.title}</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer style={{ borderTop: '1px solid var(--border)', padding: '24px', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          © {new Date().getFullYear()} LexiScan. Not legal advice. Always consult a qualified attorney.
        </p>
      </footer>
    </div>
  );
}