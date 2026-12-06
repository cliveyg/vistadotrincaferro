import { generateSecret, generateURI, verifySync } from 'otplib';

// Authy (and any RFC 6238 app) uses SHA-1, 6 digits, 30 second steps: the otplib defaults.
export const ISSUER = 'Vista do Trinca Ferro';

export function newTotpSecret() {
  return generateSecret();
}

export function totpUri(email: string, secret: string) {
  return generateURI({ strategy: 'totp', issuer: ISSUER, label: email, secret });
}

export function verifyTotp(secret: string, code: string): boolean {
  try {
    return verifySync({ strategy: 'totp', secret, token: code.replace(/\s/g, '') }).valid;
  } catch {
    // v13 throws for malformed codes (e.g. letters); treat them as simply wrong.
    return false;
  }
}
