'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { loginAction, type FormState } from '../actions';
import { SiteFooter } from '@/components/SiteFooter';

const initial: FormState = {};

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, initial);
  return (
    <>
    <main>
      <p><Link href="/en" className="admin-back">← Back to site</Link></p>
      <h1>Staff sign in</h1>
      <form action={formAction} className="card" autoComplete="on">
        {state.error && <p className="error" role="alert">{state.error}</p>}
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        <label htmlFor="code">Authy code (6 digits)</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required />
        <button type="submit" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="muted">Accounts are invite only. Ask the owner for a setup link.</p>
    </main>
      <SiteFooter copyright={`© ${new Date().getFullYear()} Vista do Trinca Ferro`} />
    </>
  );
}
