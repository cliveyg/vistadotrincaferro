'use server';

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { redirect } from 'next/navigation';
import { pool } from '@/lib/db';
import { createSession, clearSession } from '@/lib/auth';
import { newTotpSecret, totpUri, verifyTotp } from '@/lib/totp';

export type FormState = { error?: string; qrDataUrl?: string; secret?: string; token?: string };

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/** Login: email, password and current TOTP code are all required. */
export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const code = String(formData.get('code') ?? '');

  const { rows } = await pool.query(
    'SELECT id, email, name, password_hash, totp_secret, mfa_enabled FROM staff_users WHERE email = $1',
    [email],
  );
  const user = rows[0];
  // One generic message for every failure, so attackers cannot tell which check failed.
  const fail = { error: 'Invalid email, password or code.' };
  if (!user || !user.mfa_enabled || !user.password_hash || !user.totp_secret) {
    // Run a bcrypt compare anyway so response timing does not reveal whether the account exists.
    await bcrypt.compare(password, '$2a$12$abcdefghijklmnopqrstuuJ5Wd2ZuDhZ8S1nUu4s2yE7QwzPVaKiu');
    return fail;
  }
  const passwordOk = await bcrypt.compare(password, user.password_hash);
  const codeOk = verifyTotp(user.totp_secret, code);
  if (!passwordOk || !codeOk) return fail;

  await createSession({ userId: user.id, email: user.email, name: user.name });
  redirect('/admin');
}

export async function logoutAction() {
  await clearSession();
  redirect('/admin/login');
}

/**
 * Setup step 1: validates the one-time invite token, sets the password and generates a
 * TOTP secret. The account cannot log in until step 2 confirms a code from the app.
 */
export async function setupStartAction(token: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  if (password.length < 12) return { error: 'Password must be at least 12 characters.', token };
  if (password !== confirm) return { error: 'Passwords do not match.', token };

  const { rows } = await pool.query(
    `SELECT u.id AS user_id, u.email
       FROM staff_invites i JOIN staff_users u ON u.id = i.user_id
      WHERE i.token_hash = $1 AND i.used_at IS NULL AND i.expires_at > now()`,
    [sha256(token)],
  );
  const invite = rows[0];
  if (!invite) return { error: 'This setup link is invalid or has expired. Ask for a new one.' };

  const secret = newTotpSecret();
  const passwordHash = await bcrypt.hash(password, 12);
  await pool.query(
    'UPDATE staff_users SET password_hash = $1, totp_secret = $2, mfa_enabled = FALSE WHERE id = $3',
    [passwordHash, secret, invite.user_id],
  );
  const qrDataUrl = await QRCode.toDataURL(totpUri(invite.email, secret));
  return { qrDataUrl, secret, token };
}

/** Setup step 2: confirm the authenticator app works, then consume the invite and enable MFA. */
export async function setupConfirmAction(token: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const code = String(formData.get('code') ?? '');

  const { rows } = await pool.query(
    `SELECT i.id AS invite_id, u.id AS user_id, u.email, u.name, u.totp_secret
       FROM staff_invites i JOIN staff_users u ON u.id = i.user_id
      WHERE i.token_hash = $1 AND i.used_at IS NULL AND i.expires_at > now()`,
    [sha256(token)],
  );
  const invite = rows[0];
  if (!invite || !invite.totp_secret) return { error: 'This setup link is invalid or has expired. Ask for a new one.' };

  if (!verifyTotp(invite.totp_secret, code)) {
    return { error: 'That code is not correct. Check your Authy app and try again.', token };
  }

  await pool.query('UPDATE staff_users SET mfa_enabled = TRUE WHERE id = $1', [invite.user_id]);
  await pool.query('UPDATE staff_invites SET used_at = now() WHERE id = $1', [invite.invite_id]);
  await createSession({ userId: invite.user_id, email: invite.email, name: invite.name });
  redirect('/admin');
}
