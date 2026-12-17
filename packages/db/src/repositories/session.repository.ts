/**
 * @lenspay/db
 * Session repository for LensPay.
 *
 * Tracks authenticated sessions and provides secure session lookup by token.
 */

import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { sessions, type NewSession, type Session } from '../schema';

export class SessionRepository {
  async create(data: NewSession): Promise<Session> {
    const db = getDb();
    const [inserted] = await db.insert(sessions).values(data).returning();
    return inserted;
  }

  async findByToken(token: string): Promise<Session | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.token, token));
    return row ?? null;
  }

  async findByUser(userId: string): Promise<Session[]> {
    const db = getDb();
    return db.select().from(sessions).where(eq(sessions.userId, userId));
  }

  async deleteByToken(token: string): Promise<void> {
    const db = getDb();
    await db.delete(sessions).where(eq(sessions.token, token));
  }
}

export const sessionRepository = new SessionRepository();
