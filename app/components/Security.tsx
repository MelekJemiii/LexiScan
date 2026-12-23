'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { api, message } from '@/lib/client';
import { useToast } from './Toast';

interface State {
  twoStep: boolean;
  backupLeft: number;
  signIns: { at: string; device: string }[];
  encrypted: boolean;
}
const when = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Two-step sign-in, the last sign-ins, and a way to close every other session. */
export default function Security() {
  const toast = useToast();
  const [state, setState] = useState<State | null>(null);
  const [setup, setSetup] = useState<{ secret: string; picture: string } | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const load = () => api<State>('/api/auth/security').then(setState, (e) => toast(message(e)));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  useEffect(() => void load(), []);

  const send = async <T,>(body: object, done: (answer: T) => void) => {
    try {
      done(await api<T>('/api/auth/security', 'POST', body));
      await load();
    } catch (e) {
      toast(message(e));
    }
  };
  const form = (work: (values: Record<string, string>) => Promise<void>) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    e.currentTarget.reset();
    work(values);
  };
  if (!state) return null;
  const password = <label className="field">Your password<input className="input" name="password" type="password" autoComplete="current-password" required /></label>;

  return (
    <>
      <section className="stackd">
        <h2>Two-step sign-in {state.twoStep && <span className="pill pill-low">On</span>}</h2>
        {codes.length > 0 ? (
          <>
            <p>It is on. Keep these eight codes somewhere safe: each one lets you in once if you lose your phone. You will not see them again.</p>
            <pre className="codes">{codes.join('\n')}</pre>
            <div className="row"><button className="btn" onClick={() => navigator.clipboard.writeText(codes.join('\n')).then(() => toast('Codes copied'))}>Copy them</button><button className="btn btn-dark" onClick={() => setCodes([])}>I have saved them</button></div>
          </>
        ) : state.twoStep ? (
          <form onSubmit={form(({ password }) => send({ do: 'stop', password }, () => toast('Two-step sign-in is off')))}>
            <p className="soft">Signing in takes your password and a code from your app. {state.backupLeft} backup codes left.</p>
            {password}
            <button className="btn">Turn it off</button>
          </form>
        ) : setup ? (
          <form onSubmit={form(({ code }) => send<{ codes: string[] }>({ do: 'confirm', code }, (a) => (setCodes(a.codes), setSetup(null))))}>
            <p>1. Scan this with an authenticator app, such as Google Authenticator, Aegis or 1Password.</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- made on the server a moment ago */}
            <img src={setup.picture} width={232} height={232} alt="Code to scan with your authenticator app" />
            <p className="soft">No camera? Type this key: <strong style={{ overflowWrap: 'anywhere' }}>{setup.secret.match(/.{4}/g)?.join(' ')}</strong></p>
            <label className="field">2. Type the six digits it shows<input className="input" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required /></label>
            <div className="row"><button className="btn btn-dark">Turn it on</button><button type="button" className="btn" onClick={() => setSetup(null)}>Cancel</button></div>
          </form>
        ) : (
          <form onSubmit={form(({ password }) => send<{ secret: string; picture: string }>({ do: 'start', password }, setSetup))}>
            <p className="soft">Someone who learns your password still cannot get in without your phone.</p>
            {password}
            <button className="btn btn-dark">Set it up</button>
          </form>
        )}
      </section>
      <section className="stackd">
        <h2>Last sign-ins</h2>
        <ul className="signins">{state.signIns.map((s) => <li key={s.at}><span>{s.device}</span><span className="soft">{when.format(new Date(s.at))}</span></li>)}</ul>
        <button className="btn" onClick={() => send({ do: 'signOutOthers' }, () => toast('Every other device is signed out'))}>Sign out every other device</button>
        <p className="soft">{state.encrypted ? 'Your contracts are encrypted in the database (AES-256).' : 'Encryption is not set up on this server. Whoever runs it can add ENCRYPTION_KEY.'}</p>
      </section>
    </>
  );
}
