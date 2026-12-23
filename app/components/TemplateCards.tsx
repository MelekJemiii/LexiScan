import Link from 'next/link';
import { TEMPLATES } from '@/lib/templates';

const clauses = (body: string) => [...body.matchAll(/^\d+\. .+$/gm)].slice(0, 3).map((m) => m[0].replace(/\{(\w+)\}/g, '…'));

export default function TemplateCards() {
  return (
    <div className="papers">
      {TEMPLATES.map((t) => (
        <Link key={t.id} href={`/templates?use=${t.id}`}>
          <span className={`leaf leaf-${t.color}`}><span><b>{t.title}</b>{clauses(t.body).map((c) => <span key={c}>{c}</span>)}</span></span>
          <strong>{t.title}</strong>
          <span className="soft">{t.about}</span>
        </Link>
      ))}
    </div>
  );
}
