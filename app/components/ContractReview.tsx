'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Analysis, Finding, Severity } from '@/lib/analyzer';
import type { Answer, Email, Rewrite } from '@/lib/assistant';
import { diffWords } from '@/lib/diff';

export interface ReviewActions {
  ask: (question: string) => Promise<Answer>;
  email: (findings: string[], missing: string[]) => Promise<Email>;
  /** Only when AI is available. */
  rewrite?: () => Promise<Rewrite[]>;
}

const TABS = ['Clauses', 'Missing', 'Ask', 'E-mail'] as const;
type Tab = (typeof TABS)[number];
const LEVELS: Record<Severity, string> = { high: 'Push back', medium: 'Check', low: 'Good to know' };
const VERDICT = { High: 'Do not sign this yet', Medium: 'Worth a conversation first', Low: 'Nothing alarming' };

function Marked({ text, findings, active, onPick }: { text: string; findings: Finding[]; active: string | null; onPick: (id: string) => void }) {
  // Clauses can overlap, so cut the text at every start and end; the most serious clause wins.
  const pieces = useMemo(() => {
    const cuts = [...new Set([0, text.length, ...findings.flatMap((f) => [f.start, f.end])])].sort((a, b) => a - b);
    return cuts.slice(0, -1).map((start, i) => ({ start, text: text.slice(start, cuts[i + 1]), finding: findings.find((f) => f.start <= start && f.end >= cuts[i + 1]) }));
  }, [text, findings]);

  return (
    <div className="paper-text">
      {pieces.map(({ start, text: piece, finding }) =>
        finding ? (
          <mark
            key={start}
            id={`mark-${finding.id}`}
            className={`mark mark-${finding.severity}`}
            data-active={active === finding.id}
            role="button"
            tabIndex={0}
            aria-label={`${finding.title}: ${piece}`}
            onClick={() => onPick(finding.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPick(finding.id))}
          >
            {piece}
          </mark>
        ) : (
          <span key={start}>{piece}</span>
        )
      )}
    </div>
  );
}

function Redline({ before, after }: { before: string; after: string }) {
  return (
    <p className="redline">
      {diffWords(before, after).map((p, i) => (p.kind === 'same' ? <span key={i}>{p.text} </span> : p.kind === 'removed' ? <del key={i}>{p.text} </del> : <ins key={i}>{p.text} </ins>))}
    </p>
  );
}

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="btn btn-small" onClick={() => navigator.clipboard.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1800)))}>
      {done ? 'Copied' : label}
    </button>
  );
}

export default function ContractReview({ text, analysis, actions, savedRewrites = [] }: { text: string; analysis: Analysis; actions: ReviewActions; savedRewrites?: Rewrite[] }) {
  const { findings, protections, facts, score, summary } = analysis;
  const missing = protections.filter((p) => !p.present);
  const [tab, setTab] = useState<Tab>('Clauses');
  const [active, setActive] = useState<string | null>(findings[0]?.id ?? null);
  const [rewrites, setRewrites] = useState(savedRewrites);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [question, setQuestion] = useState('');
  const [thread, setThread] = useState<(Answer & { question: string })[]>([]);
  const [chosen, setChosen] = useState<string[]>(() => [...findings.filter((f) => f.severity === 'high').map((f) => f.id), ...missing.slice(0, 2).map((p) => p.id)]);
  const [email, setEmail] = useState<Email | null>(null);
  const paper = useRef<HTMLDivElement>(null);
  const [quote, setQuote] = useState<Finding | null>(null);

  const scrollTo = (id: string) => {
    const mark = document.getElementById(`mark-${id}`);
    const box = paper.current;
    if (mark && box && box.scrollHeight > box.clientHeight) box.scrollTo({ top: mark.offsetTop - box.clientHeight / 3, behavior: 'smooth' });
  };
  const pick = (id: string) => {
    setTab('Clauses');
    setActive(id);
    document.getElementById(`note-${id}`)?.scrollIntoView({ block: 'nearest' });
  };
  useEffect(() => {
    if (quote) scrollTo('quote');
  }, [quote]);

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
    if (match) setQuote({ id: 'quote', title: 'Quoted passage', severity: 'low', why: '', ask: '', excerpt, start: match.index, end: match.index + match[0].length });
  };

  return (
    <div className="review">
      <section className="paper" ref={paper} aria-label="The contract">
        <Marked text={text} findings={quote && tab === 'Ask' ? [quote] : findings} active={quote && tab === 'Ask' ? 'quote' : active} onPick={pick} />
      </section>

      <aside className="notes">
        <div className={`verdict verdict-${score.toLowerCase()}`}>
          <h2>{VERDICT[score]}</h2>
          <p>{summary}</p>
        </div>

        {Object.values(facts).some((v) => v.length) && (
          <dl className="facts">
            {(Object.entries(facts) as [string, string[]][]).filter(([, v]) => v.length).map(([name, values]) => (
              <div key={name}>
                <dt>{name[0].toUpperCase() + name.slice(1)}</dt>
                <dd>{values.join(', ')}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
              {t}
              {t === 'Clauses' && <span className="count">{findings.length}</span>}
              {t === 'Missing' && <span className="count">{missing.length}</span>}
            </button>
          ))}
        </div>
        {error && <p className="error" role="alert">{error}</p>}

        {tab === 'Clauses' && (
          <div role="tabpanel">
            {actions.rewrite && !rewrites.length && findings.some((f) => f.severity !== 'low') && (
              <button className="btn btn-primary btn-wide" disabled={busy} onClick={() => run(async () => setRewrites(await actions.rewrite!()))}>
                {busy ? 'Writing fairer clauses…' : 'Write a fairer version of each clause'}
              </button>
            )}
            {findings.map((f) => {
              const rewrite = rewrites.find((r) => r.id === f.id);
              const open = active === f.id;
              return (
                <article key={f.id} id={`note-${f.id}`} className={`note note-${f.severity}`} data-open={open}>
                  <button className="note-head" aria-expanded={open} onClick={() => (setActive(open ? null : f.id), open || scrollTo(f.id))}>
                    <span>{f.title}</span>
                    <span className="level">{LEVELS[f.severity]}</span>
                  </button>
                  {open && (
                    <div className="note-body">
                      <p>{rewrite?.explanation || f.why}</p>
                      {rewrite ? (
                        <>
                          <Redline before={f.excerpt} after={rewrite.rewrite} />
                          <CopyButton text={rewrite.rewrite} label="Copy new clause" />
                        </>
                      ) : (
                        <p className="advice">{f.ask}</p>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {!findings.length && <p className="empty">No clause stands out. Look at the Missing tab before you sign.</p>}
          </div>
        )}

        {tab === 'Missing' && (
          <ul className="protections" role="tabpanel">
            {protections.map((p) => (
              <li key={p.id} data-present={p.present}>
                <strong>{p.title}</strong>
                {p.present ? <span>Found</span> : <p>{p.why} You could add:</p>}
                {!p.present && <blockquote>{p.clause}</blockquote>}
              </li>
            ))}
          </ul>
        )}

        {tab === 'Ask' && (
          <div role="tabpanel">
            <form className="ask" onSubmit={(e) => (e.preventDefault(), ask(question))}>
              <input className="input" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="When do I get paid?" aria-label="Your question" maxLength={400} />
              <button className="btn btn-primary" disabled={busy || !question.trim()}>{busy ? 'Reading…' : 'Ask'}</button>
            </form>
            {!thread.length && (
              <div className="starters">
                {['How can I end this contract?', 'Who owns the work?', 'When do I get paid?'].map((q) => (
                  <button key={q} className="btn btn-small" disabled={busy} onClick={() => ask(q)}>{q}</button>
                ))}
              </div>
            )}
            {thread.map((t, i) => (
              <article key={thread.length - i} className="answer">
                <h3>{t.question}</h3>
                <p>{t.answer}</p>
                {t.quotes.map((q) => (
                  <button key={q} className="quote" onClick={() => showQuote(q)} title="Show in the contract">{q}</button>
                ))}
              </article>
            ))}
          </div>
        )}

        {tab === 'E-mail' && (
          <div role="tabpanel">
            <fieldset className="choices">
              <legend>What do you want to change?</legend>
              {[...findings, ...missing].map((item) => (
                <label key={item.id}>
                  <input type="checkbox" checked={chosen.includes(item.id)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, item.id] : c.filter((x) => x !== item.id)))} />
                  {'present' in item ? `Add: ${item.title.toLowerCase()}` : item.title}
                </label>
              ))}
            </fieldset>
            <button className="btn btn-primary btn-wide" disabled={busy || !chosen.length} onClick={() => run(async () => setEmail(await actions.email(findings.map((f) => f.id).filter((id) => chosen.includes(id)), missing.map((p) => p.id).filter((id) => chosen.includes(id)))))}>
              {busy ? 'Writing…' : 'Write the e-mail'}
            </button>
            {email && (
              <div className="email">
                <strong>{email.subject}</strong>
                <textarea className="input" rows={16} value={email.body} onChange={(e) => setEmail({ ...email, body: e.target.value })} aria-label="E-mail text" />
                <CopyButton text={`${email.subject}\n\n${email.body}`} label="Copy e-mail" />
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
