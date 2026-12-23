'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fillTemplate, TEMPLATES } from '@/lib/templates';
import { save, toWord } from '@/lib/word';
import { CopyButton } from '../components/ContractReview';
import Icon from '../components/Icon';

export default function TemplateForm({ id, signedIn }: { id: string; signedIn: boolean }) {
  const router = useRouter();
  const template = TEMPLATES.find((t) => t.id === id)!;
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const text = fillTemplate(template, values);
  const empty = template.fields.filter((f) => !values[f.id]?.trim()).length;

  const keep = async () => {
    const body = new FormData();
    body.append('text', text);
    body.append('name', `${template.title}${values.them ? `, ${values.them}` : ''}`);
    const res = await fetch('/api/contracts', { method: 'POST', body });
    const data = await res.json();
    if (res.ok) router.push(`/dashboard/contracts/${data.id}`);
    else setError(data.error);
  };

  return (
    <div className="make">
      <form onSubmit={(e) => e.preventDefault()}>
        {template.fields.map((f) => (
          <label key={f.id} className="field">
            {f.label}
            <input className="input" type={f.type ?? 'text'} min={f.type === 'number' ? 1 : undefined} placeholder={f.example} maxLength={160} value={values[f.id] ?? ''} onChange={(e) => setValues({ ...values, [f.id]: e.target.value })} />
          </label>
        ))}
        <p className="soft">{empty ? `${empty} left to fill in. They are marked in yellow.` : 'Everything is filled in. Read it once more before you send it.'}</p>
        <div className="row">
          <button type="button" className="btn btn-brand" onClick={async () => save(await toWord(template.title, text), `${template.title}.docx`)}><Icon name="save" /> Word file</button>
          <CopyButton text={text} label="Copy text" />
          {signedIn && <button type="button" className="btn" disabled={empty > 0} onClick={keep}>Save to my contracts</button>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <Link href="/templates" className="soft">Other templates</Link>
      </form>
      <div className="sheet"><div>{text.split(/(\[[^\]]+\])/).map((part, i) => (part.startsWith('[') ? <mark key={i}>{part}</mark> : part))}</div></div>
    </div>
  );
}
