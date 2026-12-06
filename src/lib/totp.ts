import { authenticator } from 'otplib';

// Authy (and any RFC 6238 app) uses SHA-1, 6 digits, 30 second steps: the otplib defaults.
export const ISSUER = 'Vista do Trinca Ferro';

export function newTotpSecret() {
  return authenticator.generateSecret();
}

export function totpUri(email: string, secret: string) {
  return authenticator.keyuri(email, ISSUER, secret);
}

export function verifyTotp(secret: string, code: string) {
  return authenticator.check(code.replace(/\s/g, ''), secret);
}
