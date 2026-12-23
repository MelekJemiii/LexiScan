/** Measured on 150 contracts from CUAD that were not used for training: npm run evaluate. */
const RESULTS = [
  ['Clauses it finds', 47, 86],
  ['Right when it says there is one', 55, 79],
  ['It points at the right sentence', 39, 85],
] as const;

export default function Bars() {
  return (
    <dl className="bars">
      {RESULTS.map(([name, before, now]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd><span className="bar-fill" style={{ width: `${before}%` }}>Keyword search</span><strong>{before}%</strong></dd>
          <dd className="now"><span className="bar-fill" style={{ width: `${now}%` }}>Trained reader</span><strong>{now}%</strong></dd>
        </div>
      ))}
    </dl>
  );
}
