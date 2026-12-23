const COLORS = { h: 'var(--red)', m: '#efb008', l: '#35a269' } as const;
const ROWS = 13;
// The length of each line of the drawn page, so that it looks like a text and not like a grid.
const WIDTHS = [62, 100, 94, 100, 71, 100, 97, 100, 88, 54, 100, 95, 78];

/** A contract seen from far away: grey lines, and colour where the clauses to check are. `map` looks like "h120-160 m300-320", in thousandths of the text. */
export default function Scan({ map, size = 58 }: { map: string; size?: number }) {
  const marks = [...map.matchAll(/([hml])(\d{1,4})-(\d{1,4})/g)].map(([, level, from, to]) => ({ level: level as keyof typeof COLORS, from: (Number(from) / 1000) * ROWS, to: (Number(to) / 1000) * ROWS }));
  return (
    <svg className="scan" width={size} height={size * 1.36} viewBox="0 0 58 79" aria-hidden="true">
      <rect x="0.5" y="0.5" width="57" height="78" rx="6" fill="#fff" stroke="var(--line)" />
      {WIDTHS.map((width, row) => {
        const long = (width / 100) * 42;
        const y = 8 + row * 5;
        return (
          <g key={row}>
            <rect x="8" y={y} width={long} height="2.4" rx="1.2" fill="#d8d8e4" />
            {marks.filter((m) => m.from < row + 1 && m.to > row).map((m, i) => {
              const from = Math.max(0, m.from - row) * long;
              const to = Math.max(from + 7, Math.min(1, m.to - row) * long);
              return <rect key={i} x={8 + Math.min(from, long - 7)} y={y - 0.6} width={Math.min(to, long) - Math.min(from, long - 7)} height="3.6" rx="1.8" fill={COLORS[m.level]} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}
