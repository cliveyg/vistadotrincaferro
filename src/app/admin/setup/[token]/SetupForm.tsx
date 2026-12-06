'use client';

import { useActionState } from 'react';
import { setupStartAction, setupConfirmAction, type FormState } from '../../actions';

const initial: FormState = {};

export function SetupForm({ token }: { token: string }) {
  const [startState, startFormAction, startPending] = useActionState(
    setupStartAction.bind(null, token),
    initial,
  );
  const [confirmState, confirmFormAction, confirmPending] = useActionState(
    setupConfirmAction.bind(null, token),
    initial,
  );

  if (!startState.qrDataUrl) {
    return (
      <form action={startFormAction} className="card">
        <p className="muted">Choose a password (at least 12 characters). You will then add this account to Authy.</p>
        {startState.error && <p className="error" role="alert">{startState.error}</p>}
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={12} required />
        <label htmlFor="confirm">Confirm password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={12} required />
        <button type="submit" disabled={startPending}>{startPending ? 'Saving…' : 'Continue'}</button>
      </form>
    );
  }

  return (
    <div className="card">
      <h2>1. Add to Authy</h2>
      <p>In Authy tap <strong>+</strong>, then scan this code (or enter the key manually).</p>
      <img className="qr" src={startState.qrDataUrl} alt="Authenticator setup QR code" width={240} height={240} />
      <p className="muted">Manual key:</p>
      <code className="secret">{startState.secret}</code>

      <h2>2. Confirm</h2>
      {confirmState.error && <p className="error" role="alert">{confirmState.error}</p>}
      <form action={confirmFormAction}>
        <label htmlFor="code">6-digit code from Authy</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required />
        <button type="submit" disabled={confirmPending}>{confirmPending ? 'Checking…' : 'Activate account'}</button>
      </form>
    </div>
  );
}
