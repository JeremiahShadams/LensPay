/**
 * Frontend auth helpers for LensPay.
 *
 * Session token is stored in an HttpOnly cookie (`lenspay_session`) set by
 * the API. These helpers call the API auth endpoints. The cookie is not
 * accessible via JavaScript (HttpOnly), so all auth operations go through
 * API routes.
 */

const API_BASE_URL =
  typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_BASE_URL
    ? process.env.NEXT_PUBLIC_API_BASE_URL
    : 'http://localhost:4000';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
};

export type SessionContext = {
  user: AuthUser;
  sessionId: string;
  token: string;
};

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    credentials: 'include', // send cookies
    ...init,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = body && body.error ? body.error : body && body.message ? body.message : `Request failed (${res.status})`;
    throw new Error(err);
  }
  return body;
}

export const auth = {
  /** Register a new user and create a session. */
  async register(input: { name?: string; email: string; password: string }) {
    return request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }) as Promise<{ user: AuthUser; session: SessionContext }>;
  },

  /** Sign in and create a session. */
  async signIn(input: { email: string; password: string }) {
    return request('/auth/sign-in', {
      method: 'POST',
      body: JSON.stringify(input),
    }) as Promise<{ user: AuthUser; session: SessionContext }>;
  },

  /** Sign out and revoke the session. */
  async signOut() {
    return request('/auth/sign-out', { method: 'POST' }) as Promise<{ ok: boolean }>;
  },

  /** Fetch the current session. Returns null if unauthenticated. */
  async session(): Promise<{ user: AuthUser; session: SessionContext } | null> {
    try {
      return (await request('/auth/session')) as {
        user: AuthUser;
        session: SessionContext;
      };
    } catch {
      return null;
    }
  },
};
