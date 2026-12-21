import crypto from 'node:crypto';

export const DEFAULT_ADMIN_EMAIL = 'umeranwer6890@gmail.com';
const ADMIN_PASSWORD_SALT = 'kitchena-admin-salt-2026-v1';
// Salted scrypt-SHA512 digest of the configured store owner credential.
const ADMIN_PASSWORD_HASH_HEX =
  '8d06970be60b7a5bceb3aa81762d87d6b969a041a7339e6ae0876aaeb9b8d7da05b967a960999853e92fa20429dac60d5d1113fe7283b00ea986a23dda665c8d';

export interface AdminTokenPayload {
  email: string;
  role: 'super_admin';
  iat: number;
  exp: number;
}

export function getAuthorizedAdminEmail(env: Record<string, string | undefined> = process.env): string {
  const configured = env.ADMIN_EMAIL?.trim().toLowerCase();
  return configured || DEFAULT_ADMIN_EMAIL;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isAuthorizedAdminEmail(
  emailInput: string,
  env: Record<string, string | undefined> = process.env
): boolean {
  const expectedEmail = getAuthorizedAdminEmail(env);
  const candidateEmail = (emailInput || '').trim().toLowerCase();
  if (!candidateEmail) return false;
  return timingSafeEqualString(candidateEmail, expectedEmail);
}

export function hashCustomerPassword(
  password: string,
  salt: string = crypto.randomBytes(16).toString('hex')
): {salt: string; hashHex: string} {
  const derived = crypto.scryptSync(password, salt, 64);
  return {salt, hashHex: derived.toString('hex')};
}

export function verifyCustomerPassword(password: string, salt: string, expectedHashHex: string): boolean {
  if (!password || !salt || !expectedHashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function verifyAdminCredentials(
  emailInput: string,
  passwordInput: string,
  env: Record<string, string | undefined> = process.env,
  customCredential?: {salt: string; hashHex: string} | null
): {ok: boolean; email: string} {
  const expectedEmail = getAuthorizedAdminEmail(env);
  const candidateEmail = (emailInput || '').trim().toLowerCase();
  const password = typeof passwordInput === 'string' ? passwordInput : '';

  if (!candidateEmail || !password) {
    return {ok: false, email: expectedEmail};
  }

  const emailMatches = timingSafeEqualString(candidateEmail, expectedEmail);

  const envPassword = env.ADMIN_PASSWORD?.trim();
  let passwordMatches = false;
  if (envPassword) {
    const derivedCandidate = crypto.scryptSync(password, ADMIN_PASSWORD_SALT, 64);
    const expectedDigest = crypto.scryptSync(envPassword, ADMIN_PASSWORD_SALT, 64);
    passwordMatches =
      derivedCandidate.length === expectedDigest.length &&
      crypto.timingSafeEqual(derivedCandidate, expectedDigest);
  } else if (customCredential?.salt && customCredential?.hashHex) {
    passwordMatches = verifyCustomerPassword(password, customCredential.salt, customCredential.hashHex);
  } else {
    const derivedCandidate = crypto.scryptSync(password, ADMIN_PASSWORD_SALT, 64);
    const expectedDigest = Buffer.from(ADMIN_PASSWORD_HASH_HEX, 'hex');
    passwordMatches =
      derivedCandidate.length === expectedDigest.length &&
      crypto.timingSafeEqual(derivedCandidate, expectedDigest);
  }

  return {
    ok: emailMatches && passwordMatches,
    email: expectedEmail,
  };
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function isTrustedMutationOrigin(headers: {
  origin?: string;
  host?: string;
  xForwardedHost?: string;
  xRequestedWith?: string;
}): boolean {
  if (headers.xRequestedWith && headers.xRequestedWith.trim().length > 0) {
    return true;
  }
  if (!headers.origin) {
    return false;
  }
  try {
    const originHost = new URL(headers.origin).host.toLowerCase();
    const expectedHost = (headers.xForwardedHost || headers.host || '').split(',')[0].trim().toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

export function signAdminToken(
  email: string,
  secret: string,
  ttlMs: number = 1000 * 60 * 60 * 12
): string {
  const now = Date.now();
  const payload: AdminTokenPayload = {
    email: email.trim().toLowerCase(),
    role: 'super_admin',
    iat: now,
    exp: now + ttlMs,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signatureB64 = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${signatureB64}`;
}

export function verifyAdminToken(
  token: string,
  secret: string,
  expectedEmail: string
): {valid: boolean; payload?: AdminTokenPayload} {
  if (!token || !secret) return {valid: false};
  const parts = token.split('.');
  if (parts.length !== 2) return {valid: false};
  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) return {valid: false};

  const expectedSigB64 = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  if (!timingSafeEqualString(signatureB64, expectedSigB64)) {
    return {valid: false};
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (
      !parsed ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now() ||
      parsed.role !== 'super_admin'
    ) {
      return {valid: false};
    }
    if (!timingSafeEqualString(parsed.email.trim().toLowerCase(), expectedEmail.trim().toLowerCase())) {
      return {valid: false};
    }
    return {valid: true, payload: parsed};
  } catch {
    return {valid: false};
  }
}

export interface PersistedAdminSession {
  tokenHash: string;
  email: string;
  exp: number;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function verifyPersistedAdminSession(
  token: string,
  sessions: PersistedAdminSession[] | undefined,
  expectedEmail: string
): {valid: boolean; email?: string; exp?: number} {
  if (!token || !Array.isArray(sessions) || sessions.length === 0) {
    return {valid: false};
  }
  const candidateHash = hashSessionToken(token);
  const now = Date.now();
  const normalizedExpected = expectedEmail.trim().toLowerCase();
  for (const session of sessions) {
    if (!session || typeof session.tokenHash !== 'string' || typeof session.email !== 'string') continue;
    if (typeof session.exp !== 'number' || session.exp <= now) continue;
    if (!timingSafeEqualString(session.tokenHash, candidateHash)) continue;
    if (!timingSafeEqualString(session.email.trim().toLowerCase(), normalizedExpected)) continue;
    return {valid: true, email: normalizedExpected, exp: session.exp};
  }
  return {valid: false};
}

export function signOrderAccessToken(orderId: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(`order:${orderId}`).digest('base64url');
}

export function verifyOrderAccessToken(orderId: string, token: string, secret: string): boolean {
  if (!orderId || !token || !secret) return false;
  const expected = signOrderAccessToken(orderId, secret);
  return timingSafeEqualString(token, expected);
}
