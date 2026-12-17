/**
 * Server-side auth helpers for LensPay web (Next.js App Router).
 *
 * Calls the API `/auth/session` endpoint to validate the session cookie.
 * Used in Server Components to protect routes and get the current user.
 */

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
};

export async function getSession(headers: Headers): Promise<{ user: AuthUser } | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/session`, {
      headers: {
        cookie: headers.get('cookie') ?? '',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const body = await res.json();
    return { user: body.user };
  } catch {
    return null;
  }
}
