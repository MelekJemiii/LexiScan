'use client';
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { Analysis, Finding, Severity } from '@/lib/analyzer';
import type { Answer, Email, Rewrite, Strength } from '@/lib/assistant';
import { diffWords } from '@/lib/diff';
import { bySide, findDuties } from '@/lib/duties';
import { fairClause, isFrench } from '@/lib/fair';
import { TONES, type Tone } from '@/lib/offline';
import type { Change } from '@/lib/versions';
import { save, toWord } from '@/lib/word';
import Icon from './Icon';

export interface Note {
  id: string;
  clause: string;
  author: string;
  text: string;
  guest: boolean;
}
export interface ReviewActions {
  ask: (question: string) => Promise<Answer>;
  email: (findings: string[], missing: string[], tone: Tone, wording: Record<string, string>) => Promise<Email>;
  accept?: (accepted: Record<string, string>) => void;
  comment?: (clause: string, text: string) => Promise<Note>;
  /** Only when AI is available. */
  rewrite?: () => Promise<Rewrite[]>;
  adjust?: (clause: string, current: string, strength: Strength) => Promise<string>;
}
interface Props {
  name: string;
  text: string;
  analysis: Analysis;
  actions: ReviewActions;
  side: ReactNode;
  tools?: ReactNode;
  rewrites?: Rewrite[];
  accepted?: Record<string, string>;
  comments?: Note[];
  changes?: Change[] | null;
  broken?: { id: string; title: string; proof: string }[];
}

const TABS = ['Clause', 'Missing', 'Duties', 'Ask', 'E-mail'] as const;
type Tab = (typeof TABS)[number];
export const LEVELS: Record<Severity, string> = { high: 'Change', medium: 'Discuss', low: 'Good to know' };

interface PaperProps {
  text: string;
  findings: Finding[];
  active: string | null;
  accepted?: Record<string, string>;
  comments?: Note[];
  onPick: (id: string) => void;
}

/** The contract itself, with its highlights. */
export function Paper({ text, findings, active, accepted = {}, comments = [], onPick }: PaperProps) {
  // Clauses can overlap, so cut the text at every start and end; the most serious clause wins.
  const pieces = useMemo(() => {
    const cuts = [...new Set([0, text.length, ...findings.flatMap((f) => [f.start, f.end])])].sort((a, b) => a - b);
    return cuts.slice(0, -1).map((start, i) => ({ start, end: cuts[i + 1], finding: findings.find((f) => f.start <= start && f.end >= cuts[i + 1]) }));
  }, [text, findings]);

  return (
    <div className="paper-text">
      {pieces.map(({ start, end, finding }) => {
        const piece = text.slice(start, end);
        if (!finding) return <span key={start}>{piece}</span>;
        const wording = accepted[finding.id];
        const notes = comments.filter((c) => c.clause === finding.id).length;
        const last = end === finding.end;
        return (
          <mark
            key={start}
            id={start === finding.start ? `mark-${finding.id}` : undefined}
            className={`mark mark-${finding.severity}`}
            data-active={active === finding.id}
            style={{ '--i': findings.length > 14 ? 0 : [...findings].sort((a, b) => a.start - b.start).indexOf(finding) } as CSSProperties}
            data-accepted={Boolean(wording)}
            role="button"
            tabIndex={0}
            aria-label={`${finding.title}: ${piece}`}
            onClick={() => onPick(finding.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPick(finding.id))}
          >
            {wording ? <del>{piece}</del> : piece}
            {wording && last && <> <ins>{wording}</ins></>}
            {last && notes > 0 && <span className="note-count" title={`${notes} comments`}>{notes}</span>}
          </mark>
        );
      })}
    </div>
  );
}

/** The whole contract as one line, with a mark for every clause. */
function Rail({ length, findings, active, onPick }: { length: number; findings: Finding[]; active: string | null; onPick: (id: string) => void }) {
  return (
    <div className="rail" aria-hidden="true">
      <div>{findings.map((f) => <button key={f.id} tabIndex={-1} title={f.title} className={`dot dot-${f.severity}`} data-active={f.id === active} style={{ top: `${(f.start / length) * 100}%` }} onClick={() => onPick(f.id)} />)}</div>
    </div>
  );
}

export function Redline({ before, after }: { before: string; after: string }) {
  return (
    <p className="redline">
      {diffWords(before, after).map((p, i) => (p.kind === 'same' ? <span key={i}>{p.text} </span> : p.kind === 'removed' ? <span key={i}><del>{p.text}</del> </span> : <span key={i}><ins>{p.text}</ins> </span>))}
    </p>
  );
}

export function Bubble({ note, onDelete }: { note: Note; onDelete?: () => void }) {
  return (
    <div className="bubble">
      <span className={`who ${note.guest ? '' : 'who-me'}`} aria-hidden="true">{note.author[0]?.toUpperCase()}</span>
      <p><strong>{note.author}</strong> {note.text}</p>
      {onDelete && <button className="btn btn-quiet" onClick={onDelete} aria-label="Delete this comment"><Icon name="x" size={16} /></button>}
    </div>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return <button className="btn" onClick={() => navigator.clipboard.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1800)))}>{done ? 'Copied' : label}</button>;
}

const RISK = { High: 'high', Medium: 'medium', Low: 'low' } as const;
/** "shall deliver the work" reads better as "Deliver the work" under the name of who has to do it. */
const plainDuty = (text: string) => {
  const plain = text.replace(/^(?:shall|must|will|agrees? to|undertakes? to) (?!not )/i, '');
  return plain[0].toUpperCase() + plain.slice(1);
};
const KIND = { changed: 'Changed', added: 'New', removed: 'Removed' };

export default function ContractReview({ name, text, analysis, actions, side, tools, rewrites: savedRewrites = [], accepted: savedAccepted = {}, comments: savedComments = [], changes, broken = [] }: Props) {
  const { findings, protections, facts, score, summary } = analysis;
  const missing = protections.filter((p) => !p.present);
  const french = useMemo(() => isFrench(text), [text]);
  const sides = useMemo(() => bySide(findDuties(text)), [text]);
  const [tab, setTab] = useState<Tab>('Clause');
  const [view, setView] = useState<'contract' | 'changes'>('contract');
  const [active, setActive] = useState<string | null>(findings[0]?.id ?? null);
  const [rewrites, setRewrites] = useState(savedRewrites);
  const [wording, setWording] = useState<Record<string, string>>(savedAccepted);
  const [accepted, setAccepted] = useState(savedAccepted);
  const [comments, setComments] = useState(savedComments);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [question, setQuestion] = useState('');
  const [thread, setThread] = useState<(Answer & { question: string })[]>([]);
  const [chosen, setChosen] = useState<string[]>(() => [...findings.filter((f) => f.severity === 'high').map((f) => f.id), ...missing.slice(0, 2).map((p) => p.id)]);
  const [tone, setTone] = useState<Tone>('friendly');
  const [email, setEmail] = useState<Email | null>(null);
  const [quote, setQuote] = useState<Finding | null>(null);

  const index = findings.findIndex((f) => f.id === active);
  const current = findings[index];
  const rewrite = rewrites.find((r) => r.id === active);
  const proposal = current && (wording[current.id] ?? rewrite?.rewrite ?? fairClause(current, french));

  const pick = (id: string, scroll = false) => {
    setTab('Clause');
    setView('contract');
    setActive(id);
    setQuote(null);
    if (scroll) requestAnimationFrame(() => document.getElementById(`mark-${id}`)?.scrollIntoView({ block: 'center' }));
  };
  const accept = (id: string, value: string | null) => {
    const next = { ...accepted };
    if (value) next[id] = value;
    else delete next[id];
    setAccepted(next);
    actions.accept?.(next);
  };
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const ask = (q: string) =>
    q.trim() &&
    run(async () => {
      const answer = await actions.ask(q);
      setThread((t) => [{ ...answer, question: q }, ...t]);
      setQuestion('');
    });
  const showQuote = (excerpt: string) => {
    const pattern = excerpt.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const match = new RegExp(pattern, 'i').exec(text);
    if (!match) return;
    setView('contract');
    setQuote({ id: 'quote', title: 'Quoted passage', severity: 'medium', why: '', ask: '', excerpt, start: match.index, end: match.index + match[0].length });
    requestAnimationFrame(() => document.getElementById('mark-quote')?.scrollIntoView({ block: 'center' }));
  };
  const writeEmail = (withTone: Tone) => {
    setTone(withTone);
    return run(async () => setEmail(await actions.email(findings.map((f) => f.id).filter((id) => chosen.includes(id)), missing.map((p) => p.id).filter((id) => chosen.includes(id)), withTone, accepted)));
  };
  const word = () => run(async () => save(await toWord(name, text, findings.filter((f) => accepted[f.id]).map((f) => ({ start: f.start, end: f.end, replacement: accepted[f.id] }))), `${name.replace(/\.\w+$/, '')} with changes.docx`));
  const changed = Object.keys(accepted).length;

  return (
    <div className="ws">
      <div className="side">
        {side}
        <nav className="card outline" aria-label="Clauses">
          <h2>Clauses</h2>
          {findings.map((f) => (
            <button key={f.id} aria-current={f.id === active} onClick={() => pick(f.id, true)}>
              <span className={`dot dot-${accepted[f.id] ? 'low' : f.severity}`} />
              {f.title}
            </button>
          ))}
        </nav>
      </div>

      <div className="review">
        <div className="bar">
          <strong className="name">{name}</strong>
          <span className={`pill pill-${RISK[score]}`}>{score} risk</span>
          <span className="push" />
          {tools}
          <button className="btn btn-brand" onClick={() => setTab('E-mail')}>Send changes</button>
        </div>

        <section className="paper" aria-label="The contract">
          {!!changes?.length && (
            <div className="paper-tabs" role="tablist">
              <button role="tab" aria-selected={view === 'contract'} onClick={() => setView('contract')}>Contract</button>
              <button role="tab" aria-selected={view === 'changes'} onClick={() => setView('changes')}>What they changed <span className="pill">{changes.length}</span></button>
            </div>
          )}
          {view === 'changes' && changes ? (
            <div className="changes">
              {changes.map((c, i) => (
                <article key={i} className={`change ${c.risk ? 'change-risk' : ''}`}>
                  <div className="row">
                    <span className={`pill pill-${c.kind === 'added' ? 'low' : c.kind === 'removed' ? 'high' : 'medium'}`}>{KIND[c.kind]}</span>
                    {c.risk && <strong className="error">{c.risk}. This was not in the last version.</strong>}
                  </div>
                  <Redline before={c.before} after={c.after} />
                </article>
              ))}
            </div>
          ) : (
            <>
            {!quote && findings.length > 0 && <Rail length={text.length} findings={findings} active={active} onPick={(id) => pick(id, true)} />}
            <Paper text={text} findings={quote ? [quote] : findings} active={quote ? 'quote' : active} accepted={quote ? {} : accepted} comments={comments} onPick={pick} />
            </>
          )}
        </section>

        <aside className="panel">
          <div className="stick">
            <div className="tabs" role="tablist">
              {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}
            </div>
            {error && <p className="error" role="alert">{error}</p>}

            {tab === 'Clause' && (
              <div className="pane" role="tabpanel">
                {current ? (
                  <>
                    <div className="step">
                      <span>{index + 1} of {findings.length}</span>
                      <span className="row">
                        <button className="btn" disabled={index < 1} onClick={() => pick(findings[index - 1].id, true)}>Previous</button>
                        <button className="btn" disabled={index === findings.length - 1} onClick={() => pick(findings[index + 1].id, true)}>Next</button>
                      </span>
                    </div>
                    <div className="row"><span className={`pill pill-${current.severity === 'low' ? 'low' : current.severity}`}>{LEVELS[current.severity]}</span></div>
                    <h2>{current.title}</h2>
                    <p className="soft">{rewrite?.explanation || current.why}</p>
                    {proposal ? (
                      <>
                        <div className="card"><Redline before={current.excerpt} after={proposal} /></div>
                        <div className="row">
                          {accepted[current.id] === proposal ? (
                            <button className="btn" onClick={() => accept(current.id, null)}>Undo</button>
                          ) : (
                            <button className="btn btn-dark" onClick={() => accept(current.id, proposal)}>Use it</button>
                          )}
                          {actions.adjust && (['softer', 'stricter'] as const).map((s) => (
                            <button key={s} className="btn" disabled={busy} onClick={() => run(async () => setWording({ ...wording, [current.id]: await actions.adjust!(current.id, proposal, s) }))}>{s === 'softer' ? 'Softer' : 'Stricter'}</button>
                          ))}
                        </div>
                        {!rewrite && <p className="soft">{current.ask}</p>}
                      </>
                    ) : (
                      <p><strong>Tip.</strong> {current.ask}</p>
                    )}
                    {actions.rewrite && !rewrites.length && (
                      <button className="btn" disabled={busy} onClick={() => run(async () => setRewrites(await actions.rewrite!()))}>{busy ? 'Writing…' : 'Adapt every wording to this contract'}</button>
                    )}
                    {actions.comment && (
                      <>
                        <hr className="rule" />
                        {comments.filter((c) => c.clause === current.id).map((c) => <Bubble key={c.id} note={c} />)}
                        <form className="ask" onSubmit={(e) => (e.preventDefault(), draft.trim() && run(async () => (setComments([...comments, await actions.comment!(current.id, draft)]), setDraft(''))))}>
                          <input className="input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Comment on this clause" aria-label="Comment on this clause" maxLength={1000} />
                          <button className="btn" disabled={busy || !draft.trim()}>Add</button>
                        </form>
                      </>
                    )}
                  </>
                ) : (
                  <p className="empty">No clause stands out. Look at the Missing tab before you sign.</p>
                )}
                {!!broken.length && (
                  <div className="broken">
                    <strong>{broken.length === 1 ? 'Breaks one of your rules' : `Breaks ${broken.length} of your rules`}</strong>
                    <ul>{broken.map((r) => <li key={r.id}>{r.title}</li>)}</ul>
                  </div>
                )}
                <p>{summary}</p>
                <dl className="facts">
                  {(Object.entries(facts) as [string, string[]][]).filter(([, v]) => v.length).map(([key, values]) => (
                    <div key={key} style={{ display: 'contents' }}>
                      <dt>{key[0].toUpperCase() + key.slice(1)}</dt>
                      <dd>{values.join(', ')}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {tab === 'Missing' && (
              <div className="pane" role="tabpanel">
                <h2>{missing.length ? `${missing.length} protections are missing` : 'The usual protections are there'}</h2>
                {[...missing, ...protections.filter((p) => p.present)].map((p) => (
                  <div key={p.id} className="gap" data-present={p.present}>
                    <strong>{p.title}</strong>
                    {p.present ? <span>Found</span> : <><p>{p.why} You could add:</p><blockquote>{p.clause}</blockquote></>}
                  </div>
                ))}
              </div>
            )}

            {tab === 'Duties' && (
              <div className="pane" role="tabpanel">
                <h2>Who has to do what</h2>
                {!sides.length && <p>No sentence with a clear duty was found, such as “The Client shall pay”.</p>}
                {sides.map(([who, list]) => (
                  <section key={who} className="duties">
                    <h3>{who} <span className="pill">{list.length}</span></h3>
                    <ul>{list.map((d, i) => <li key={i}><button onClick={() => showQuote(d.text.replace(/…$/, ''))} title="Show in the contract">{plainDuty(d.text)}</button>{d.deadline && <span className="pill pill-medium">{d.deadline}</span>}</li>)}</ul>
                  </section>
                ))}
              </div>
            )}

            {tab === 'Ask' && (
              <div className="pane" role="tabpanel">
                <h2>Ask about this contract</h2>
                <form className="ask" onSubmit={(e) => (e.preventDefault(), ask(question))}>
                  <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="When do I get paid?" aria-label="Your question" maxLength={400} />
                  <button className="btn btn-brand" disabled={busy || !question.trim()}>{busy ? 'Reading…' : 'Ask'}</button>
                </form>
                {!thread.length && (
                  <div className="starters">
                    {['Can they stop the project tomorrow?', 'Who owns the work?', 'When do I get paid?'].map((q) => <button key={q} className="btn" disabled={busy} onClick={() => ask(q)}>{q}</button>)}
                  </div>
                )}
                {thread.map((t, i) => (
                  <div key={thread.length - i} className="pane">
                    <p className="mine">{t.question}</p>
                    <p>{t.answer}</p>
                    {t.quotes.map((q) => <button key={q} className="quote" onClick={() => showQuote(q)} title="Show in the contract">{q}</button>)}
                  </div>
                ))}
              </div>
            )}

            {tab === 'E-mail' && (
              <div className="pane" role="tabpanel">
                <h2>Ask for changes</h2>
                <fieldset className="choices">
                  <legend>What do you want to change?</legend>
                  {[...findings.filter((f) => f.severity !== 'low'), ...missing].map((item) => (
                    <label key={item.id}>
                      <input type="checkbox" checked={chosen.includes(item.id)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, item.id] : c.filter((x) => x !== item.id)))} />
                      {'present' in item ? `Add: ${item.title.toLowerCase()}` : item.title}
                    </label>
                  ))}
                </fieldset>
                <div className="tabs" role="group" aria-label="Tone">
                  {TONES.map((t) => <button key={t} role="tab" aria-selected={tone === t} disabled={busy || !chosen.length} onClick={() => (email ? writeEmail(t) : setTone(t))}>{t[0].toUpperCase() + t.slice(1)}</button>)}
                </div>
                <button className="btn btn-brand" disabled={busy || !chosen.length} onClick={() => writeEmail(tone)}>{busy ? 'Writing…' : email ? 'Write it again' : 'Write the e-mail'}</button>
                {email && (
                  <>
                    <input className="input" value={email.subject} onChange={(e) => setEmail({ ...email, subject: e.target.value })} aria-label="Subject" />
                    <textarea className="input" rows={13} value={email.body} onChange={(e) => setEmail({ ...email, body: e.target.value })} aria-label="E-mail text" />
                    <div className="row">
                      <a className="btn btn-dark" href={`mailto:?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`}><Icon name="mail" /> Open in my mail</a>
                      <CopyButton text={`${email.subject}\n\n${email.body}`} label="Copy" />
                    </div>
                  </>
                )}
                <hr className="rule" />
                <p className="soft">{changed ? `${changed === 1 ? 'One clause' : `${changed} clauses`} changed. In the Word file, the other side sees each change and can accept it.` : 'Press “Use it” on a clause to change it. You can then download a Word file with the changes marked.'}</p>
                <button className="btn" disabled={busy || !changed} onClick={word}><Icon name="save" /> Word file with my changes</button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
