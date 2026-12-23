'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Logo from './Logo';

export default function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const register = mode === 'register';

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/auth/${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))) });
      const data = await res.json();
      if (data.needsCode) setNeedsCode(true);
      else if (res.ok) return router.push('/dashboard');
      else setError(data.error);
    } catch {
      setError('No connection. Check your network and try again.');
    }
    setBusy(false);
  };

  return (
    <div className="auth-page"><main className="auth">
      <Logo />
      <h1>{register ? 'Create your account' : 'Sign in'}</h1>
      <form onSubmit={submit}>
        {register && <label className="field">Name<input className="input" name="name" autoComplete="name" required /></label>}
        <label className="field">E-mail<input className="input" name="email" type="email" autoComplete="email" required /></label>
        <label className="field">Password<input className="input" name="password" type="password" minLength={register ? 8 : undefined} autoComplete={register ? 'new-password' : 'current-password'} required /></label>
        {needsCode && <label className="field">Code from your authenticator app<input className="input" name="code" inputMode="text" autoComplete="one-time-code" maxLength={12} autoFocus required /><span className="soft">Lost your phone? Use one of your backup codes.</span></label>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-brand" disabled={busy}>{register ? 'Create account' : 'Sign in'}</button>
      </form>
      <p>{register ? <>Already have one? <Link href="/login">Sign in</Link></> : <>New here? <Link href="/register">Create an account</Link></>}</p>
    </main></div>
  );
}
