'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, message } from '@/lib/client';
import Icon from './Icon';

export const ACCEPT = '.pdf,.docx,image/png,image/jpeg,image/webp';

export default function Upload() {
  const router = useRouter();
  const [reading, setReading] = useState('');
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');

  const upload = async (file?: File) => {
    if (!file || reading) return;
    setError('');
    setReading(file.name);
    const body = new FormData();
    body.append('file', file);
    try {
      const { id } = await api<{ id: string }>('/api/contracts', 'POST', body);
      router.push(`/dashboard/contracts/${id}`);
    } catch (e) {
      setError(message(e));
      setReading('');
    }
  };

  return (
    <>
      <label className="drop" data-over={over} onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)} onDrop={(e) => (e.preventDefault(), setOver(false), upload(e.dataTransfer.files[0]))}>
        <input type="file" accept={ACCEPT} disabled={!!reading} onChange={(e) => upload(e.target.files?.[0])} />
        <Icon name="up" size={28} />
        <span>
          <strong>{reading ? `Reading ${reading}…` : 'Drop a contract here, or choose a file'}</strong>
          <span className="soft">{reading ? 'Scans take a little longer.' : 'PDF, Word, or a photo of the pages. Up to 10 MB.'}</span>
        </span>
      </label>
      {error && <p className="error" role="alert" style={{ marginBottom: 24 }}>{error}</p>}
    </>
  );
}
