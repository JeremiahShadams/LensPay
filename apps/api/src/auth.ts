/**
 * @lenspay/api
 * Authentication helpers for the LensPay API.
 *
 * Provides:
 * - Password hashing using Node's built-in crypto (scrypt) with explicit
 *   cost parameters and versioned format.
 * - Timing-safe password comparison.
 * - Session validation (`checkAuth`) for protected routes.
 * - Session creation and revocation.
 *
 * Sessions are stored in PostgreSQL via @lenspay/db. Session tokens are
 * hashed (SHA-256) before storage so a database disclosure does not expose
 * live session tokens. The session token is expected in the
 * `Authorization: Bearer <token>` header or the `lenspay_session` cookie.
 */

import crypto from 'crypto';
import {
  sessionRepository,
  userRepository,
  accountRepository,
  verificationRepository,
} from '@lenspay/db';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export { SESSION_TTL_MS };

const SALT_LENGTH = 16;
const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384; // N: CPU/memory cost
const SCRYPT_BLOCK_SIZE = 8; // r
const SCRYPT_PARALLELISM = 1; // p
const PASSWORD_HASH_VERSION = 1;
const MAX_PASSWORD_LENGTH = 128;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
}

export interface SessionContext {
  user: AuthUser;
  sessionId: string;
  token: string;
}

/** Hash a password with scrypt and a random salt.
 *
 * Format: `v${PASSWORD_HASH_VERSION}:${saltHex}:${derivedHex}`
 * The version prefix allows future parameter upgrades.
 */
export function hashPassword(password: string): string {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('password must be a non-empty string');
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error('password exceeds maximum length');
  }
  const salt = crypto.randomBytes(SALT_LENGTH).toString('hex');
  const derived = crypto.scryptSync(
    password,
    salt,
    SCRYPT_KEYLEN,
    { N: SCRYPT_COST, r: SCRYPT_BLOCK_SIZE, p: SCRYPT_PARALLELISM },
  );
  return `v${PASSWORD_HASH_VERSION}:${salt}:${derived.toString('hex')}`;
}

/** Verify a password against a stored hash using timing-safe comparison. */
export function verifyPassword(password: string, stored: string): boolean {
  if (typeof password !== 'string' || typeof stored !== 'string') {
    return false;
  }
  const parts = stored.split(':');
  if (parts.length !== 3) return false;
  const [version, salt, hash] = parts;
  if (version !== `v${PASSWORD_HASH_VERSION}`) return false;
  if (!salt || !hash) return false;

  const derived = crypto.scryptSync(
    password,
    salt,
    SCRYPT_KEYLEN,
    { N: SCRYPT_COST, r: SCRYPT_BLOCK_SIZE, p: SCRYPT_PARALLELISM },
  );
  const derivedHex = derived.toString('hex');

  // Timing-safe comparison to prevent timing attacks.
  const a = Buffer.from(derivedHex, 'utf8');
  const b = Buffer.from(hash, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Generate a cryptographically random session token. */
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/** Hash a session token before storage. Raw tokens are never persisted. */
export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Extract the session token from Authorization Bearer or cookie. */
export function extractSessionToken(
  authorization?: string,
  cookie?: string,
): string | null {
  if (authorization?.startsWith('Bearer ')) {
    return authorization.slice('Bearer '.length);
  }
  if (cookie) {
    const match = cookie.match(/(?:^|; )lenspay_session=([^;]+)/);
    if (match) return match[1];
  }
  return null;
}

/** Validate a session token and return the user + session context. */
export async function validateSession(
  token: string,
): Promise<SessionContext | null> {
  const tokenHash = hashSessionToken(token);
  const session = await sessionRepository.findByToken(tokenHash);
  if (!session) return null;

  const now = new Date();
  if (session.expiresAt < now) {
    await sessionRepository.deleteByToken(tokenHash);
    return null;
  }

  const user = await userRepository.findById(session.userId);
  if (!user) return null;

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
    },
    sessionId: session.id,
    token,
  };
}

/**
 * Check authentication on a Fastify request. Returns the session context
 * if valid. The caller is responsible for sending a 401 response if this
 * returns null.
 */
export async function checkAuth(
  authorization?: string,
  cookie?: string,
): Promise<SessionContext | null> {
  const token = extractSessionToken(authorization, cookie);
  if (!token) return null;
  return validateSession(token);
}

/** Create a session for a user. Stores only a hash of the token. */
export async function createSession(
  userId: string,
  opts: { ipAddress?: string; userAgent?: string } = {},
): Promise<{ sessionId: string; token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const session = await sessionRepository.create({
    id: crypto.randomBytes(16).toString('hex'),
    token: tokenHash,
    expiresAt,
    ipAddress: opts.ipAddress,
    userAgent: opts.userAgent,
    userId,
  });
  return { sessionId: session.id, token, expiresAt: session.expiresAt };
}

/** Revoke (delete) a session by raw token. */
export async function revokeSession(token: string): Promise<void> {
  await sessionRepository.deleteByToken(hashSessionToken(token));
}
