import type { Row } from '@/lib/client';
import { daysUntil, showDate, type ContractDate } from '@/lib/dates';

type Marked = ContractDate & { row: Row };
const short = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

/** The next twelve months on one line, with a point for every date. */
export default function Year({ dates }: { dates: Marked[] }) {
  const now = new Date();
  const first = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const months = Array.from({ length: 13 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1)));
  const length = months[12].getTime() - first;
  const at = (time: number) => ((time - first) / length) * 100;
  const shown = dates.filter((d) => daysUntil(d.date) >= 0 && Date.parse(d.date) < months[12].getTime());
  if (!shown.length) return null;
  return (
    <div className="year" role="img" aria-label={`The next twelve months: ${shown.map((d) => `${d.label}, ${showDate(d.date)}`).join('; ')}`}>
      <div className="year-months">{months.slice(0, 12).map((m) => <span key={m.getTime()}>{short(m)}</span>)}</div>
      <div className="year-line">
        <i className="year-now" style={{ left: `${at(now.getTime())}%` }} />
        {shown.map((d, i) => <i key={d.row.id + d.id} className={`dot dot-${daysUntil(d.date) < 15 ? 'high' : daysUntil(d.date) < 45 ? 'medium' : 'low'}`} title={`${d.label}: ${d.row.name}, ${showDate(d.date)}`} style={{ left: `${at(Date.parse(d.date))}%`, top: i % 2 ? 26 : 8 }} />)}
      </div>
    </div>
  );
}
