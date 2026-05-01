'use client';
import { useEffect, useState } from 'react';

interface RiskGaugeProps {
  score: 'Low' | 'Medium' | 'High';
  riskCount: number;
}

const CONFIG = {
  Low:    { pct: 20, color: '#22c55e', label: 'Low Risk',    bg: 'rgba(34,197,94,0.08)',  border: 'rgba(34,197,94,0.2)',  icon: '✓' },
  Medium: { pct: 55, color: '#eab308', label: 'Medium Risk', bg: 'rgba(234,179,8,0.08)', border: 'rgba(234,179,8,0.2)', icon: '⚡' },
  High:   { pct: 92, color: '#ef4444', label: 'High Risk',   bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.2)', icon: '⚠' },
};

export default function RiskGauge({ score, riskCount }: RiskGaugeProps) {
  const [animated, setAnimated] = useState(false);
  const cfg = CONFIG[score];

  // SVG arc parameters
  const R = 70;
  const cx = 90;
  const cy = 90;
  const startAngle = -210; // degrees (bottom-left)
  const totalAngle = 240;  // sweep

  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const arcPath = (pct: number) => {
    const sweep = totalAngle * (animated ? pct / 100 : 0);
    const start = toRad(startAngle);
    const end = toRad(startAngle + sweep);
    const x1 = cx + R * Math.cos(start);
    const y1 = cy + R * Math.sin(start);
    const x2 = cx + R * Math.cos(end);
    const y2 = cy + R * Math.sin(end);
    const largeArc = sweep > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${R} ${R} 0 ${largeArc} 1 ${x2} ${y2}`;
  };

  const trackPath = () => {
    const sweep = totalAngle;
    const start = toRad(startAngle);
    const end = toRad(startAngle + sweep);
    const x1 = cx + R * Math.cos(start);
    const y1 = cy + R * Math.sin(start);
    const x2 = cx + R * Math.cos(end);
    const y2 = cy + R * Math.sin(end);
    return `M ${x1} ${y1} A ${R} ${R} 0 1 1 ${x2} ${y2}`;
  };

  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 100);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 32,
        padding: '28px 32px',
        background: cfg.bg,
        border: `1px solid ${cfg.border}`,
        borderRadius: 14,
      }}
    >
      {/* SVG Gauge */}
      <div style={{ flexShrink: 0 }}>
        <svg width="180" height="120" viewBox="0 0 180 120">
          {/* Track */}
          <path
            d={trackPath()}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Active arc */}
          <path
            d={arcPath(cfg.pct)}
            fill="none"
            stroke={cfg.color}
            strokeWidth="10"
            strokeLinecap="round"
            style={{ transition: 'all 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)', filter: `drop-shadow(0 0 6px ${cfg.color}60)` }}
          />
          {/* Center label */}
          <text x={cx} y={cy - 4} textAnchor="middle" fill={cfg.color} fontSize="28" fontWeight="800" fontFamily="Syne, sans-serif">
            {cfg.icon}
          </text>
          <text x={cx} y={cy + 16} textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize="11" fontFamily="DM Sans, sans-serif">
            {riskCount} clause{riskCount !== 1 ? 's' : ''}
          </text>
        </svg>
      </div>

      {/* Text */}
      <div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
          Contract Risk Level
        </div>
        <div style={{ fontSize: 32, fontWeight: 800, fontFamily: 'Syne', color: cfg.color, lineHeight: 1, marginBottom: 8 }}>
          {cfg.label}
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 260 }}>
          {score === 'High' && 'This contract contains multiple high-severity clauses. Legal review is strongly recommended before signing.'}
          {score === 'Medium' && 'Some clauses warrant attention. Consider reviewing with a lawyer or negotiating the flagged terms.'}
          {score === 'Low' && 'This contract appears relatively straightforward. Review the suggestions below before signing.'}
        </div>
      </div>
    </div>
  );
}