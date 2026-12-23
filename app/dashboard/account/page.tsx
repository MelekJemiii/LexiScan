'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api, message } from '@/lib/client';
import Security from '../../components/Security';
import { Shell } from '../../components/Nav';
import { useToast } from '../../components/Toast';

export default function AccountPage() {
  const toast = useToast();
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => void api<{ user: { name: string; email: string } }>('/api/auth/me').then((d) => setUser(d.user), (e) => setError(message(e))), []);

  const send = (url: string, method: string, done: () => void) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (method === 'DELETE' && !confirm('Delete your account and every contract in it? This cannot be undone.')) return;
    try {
      await api(url, method, Object.fromEntries(new FormData(form)));
      form.reset();
      done();
    } catch (err) {
      toast(message(err));
    }
  };

  return (
    <Shell>
      <div className="page-head"><div><h1>Your account</h1><p>{user?.email}</p></div></div>
      {error && <p className="error" role="alert">{error}</p>}
      {user && (
        <div className="forms">
          <form onSubmit={send('/api/auth/update', 'PATCH', () => (toast('Name saved'), router.refresh()))}>
            <label className="field">Name, shown on your comments<input className="input" name="name" defaultValue={user.name} required maxLength={60} /></label>
            <button className="btn btn-dark">Save name</button>
          </form>
          <form onSubmit={send('/api/auth/update', 'PATCH', () => toast('Password changed. Your other devices are signed out.'))}>
            <label className="field">Current password<input className="input" name="currentPassword" type="password" autoComplete="current-password" required /></label>
            <label className="field">New password<input className="input" name="newPassword" type="password" autoComplete="new-password" minLength={8} required /></label>
            <button className="btn btn-dark">Change password</button>
          </form>
          <Security />
          <form onSubmit={send('/api/auth/me', 'DELETE', () => location.assign('/'))}>
            <h2>Delete everything</h2>
            <p className="soft">This removes your account, your contracts, their versions and their comments.</p>
            <label className="field">Password<input className="input" name="password" type="password" autoComplete="current-password" required /></label>
            <button className="btn" style={{ background: 'var(--pink)', color: 'var(--pink-ink)' }}>Delete my account</button>
          </form>
        </div>
      )}
    </Shell>
  );
}
