// Measures the clause reader on the 150 CUAD contracts that the model never saw.
// 1. Download CUAD_v1.json from https://huggingface.co/datasets/theatticusproject/cuad
// 2. npm run evaluate -- path/to/CUAD_v1.json
import { readFileSync } from 'node:fs'
import { register } from 'node:module'

// Lets Node read our TypeScript files, which import each other without an extension.
register(
  'data:text/javascript,' +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith('./') && !/\\.\\w+$/.test(s)) s += '.ts'
      const r = await next(s, c); return s.endsWith('.json') ? { ...r, importAttributes: { type: 'json' } } : r }`)
)
const { checkProtections, findClauses } = await import('../lib/analyzer.ts')

const [file] = process.argv.slice(2)
if (!file) {
  console.error('Usage: npm run evaluate -- <CUAD_v1.json>')
  process.exit(1)
}
const contracts = JSON.parse(readFileSync(file, 'utf8')).data
const test = JSON.parse(readFileSync(new URL('./test-contracts.json', import.meta.url), 'utf8'))
const NAMES = {
  law: 'Governing Law', assignment: 'Anti-Assignment', cap: 'Cap On Liability', irrevocable: 'Irrevocable Or Perpetual License', audit: 'Audit Rights', renewal: 'Renewal Term', insurance: 'Insurance',
  nosolicit: 'No-Solicit Of Employees', nosue: 'Covenant Not To Sue', termination: 'Termination For Convenience', ip: 'Ip Ownership Assignment', share: 'Revenue/Profit Sharing', minimum: 'Minimum Commitment',
  exclusive: 'Exclusivity', unlimited: 'Uncapped Liability', noncompete: 'Non-Compete', after: 'Post-Termination Services', penalty: 'Liquidated Damages',
  control: 'Change Of Control', firstright: 'Rofr/Rofo/Rofn', warranty: 'Warranty Duration',
}
const sums = Object.fromEntries(Object.keys(NAMES).map((id) => [id, { right: 0, extra: 0, missed: 0, place: 0 }]))
const started = Date.now()
for (const n of test) {
  const { context, qas } = contracts[n].paragraphs[0]
  const found = new Map(findClauses(context).map((f) => [f.id, f]))
  for (const p of checkProtections(context)) if (p.id === 'cap' && p.present) found.set('cap', p)
  for (const [id, name] of Object.entries(NAMES)) {
    const marked = qas.find((q) => q.id.endsWith(`__${name}`)).answers
    const hit = found.get(id)
    const s = sums[id]
    if (hit && marked.length) {
      s.right++
      if (marked.some((m) => Math.min(hit.end, m.answer_start + m.text.length) - Math.max(hit.start, m.answer_start) > 15)) s.place++
    } else if (hit) s.extra++
    else if (marked.length) s.missed++
  }
}
const percent = (a, b) => `${Math.round((100 * a) / (b || 1))}%`.padStart(5)
console.log(`${test.length} contracts, ${Math.round((Date.now() - started) / test.length)} ms each\n${'clause'.padEnd(13)}found  right when it says so  F1`)
let mean = 0
// The first version of the model knew 18 kinds. Their total stays comparable over time.
const NEW = ['control', 'firstright', 'warranty']
const first = { right: 0, extra: 0, missed: 0, place: 0, f1: 0 }
const all = { right: 0, extra: 0, missed: 0, place: 0 }
for (const [id, s] of Object.entries(sums)) {
  const f1 = (2 * s.right) / (2 * s.right + s.extra + s.missed)
  mean += f1 / Object.keys(sums).length
  for (const k in all) if (!(k === 'place' && id === 'cap')) all[k] += s[k]
  if (!NEW.includes(id)) {
    for (const k of ['right', 'extra', 'missed']) first[k] += s[k]
    if (id !== 'cap') first.place += s.place
    first.f1 += f1 / 18
  }
  console.log(`${id.padEnd(13)}${percent(s.right, s.right + s.missed)} ${percent(s.right, s.right + s.extra)}  ${f1.toFixed(2)}`)
}
console.log(`all          ${percent(all.right, all.right + all.missed)} ${percent(all.right, all.right + all.extra)}  mean F1 ${mean.toFixed(2)}, right sentence ${percent(all.place, all.right - sums.cap.right)}`)
console.log(`first 18     ${percent(first.right, first.right + first.missed)} ${percent(first.right, first.right + first.extra)}  mean F1 ${first.f1.toFixed(2)}, right sentence ${percent(first.place, first.right - sums.cap.right)}`)
