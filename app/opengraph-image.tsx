import { ImageResponse } from 'next/og';

export const alt = 'LexiScan: contracts, without the headache';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const LINE = { height: 18, borderRadius: 9, background: '#e4e4ec' };

/** The picture that appears when someone shares a link to the site. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#3a36c9', color: '#fff', padding: '70px 0 0 80px', gap: 60 }}>
        <div style={{ display: 'flex', flexDirection: 'column', width: 560 }}>
          <div style={{ fontSize: 40, fontWeight: 700 }}>LexiScan</div>
          <div style={{ fontSize: 92, lineHeight: 1, letterSpacing: -4, fontWeight: 700, marginTop: 70 }}>Contracts, without the headache</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', width: 560, height: 620, background: '#fff', borderRadius: '28px 0 0 0', padding: 48, gap: 24 }}>
          <div style={{ ...LINE, width: '80%' }} />
          <div style={{ ...LINE, width: '94%' }} />
          <div style={{ ...LINE, width: '60%' }} />
          <div style={{ display: 'flex', background: '#ffd9e0', color: '#8f1031', borderRadius: 14, padding: '18px 22px', fontSize: 30 }}>You cover their losses</div>
          <div style={{ ...LINE, width: '90%' }} />
          <div style={{ ...LINE, width: '72%' }} />
          <div style={{ display: 'flex', background: '#d5f3e1', color: '#0b5a34', borderRadius: 14, padding: '18px 22px', fontSize: 30 }}>Fairer wording, ready to send</div>
          <div style={{ ...LINE, width: '86%' }} />
        </div>
      </div>
    ),
    size
  );
}
