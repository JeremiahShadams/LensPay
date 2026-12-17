/**
 * @lenspay/db
 * User repository for LensPay.
 *
 * Manages user accounts for authentication and session ownership.
 */

import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { users, type NewUser, type User } from '../schema';

export class UserRepository {
  async create(data: NewUser): Promise<User> {
    const db = getDb();
    const [inserted] = await db.insert(users).values(data).returning();
    return inserted;
  }

  async findById(id: string): Promise<User | null> {
    const db = getDb();
    const [row] = await db.select().from(users).where(eq(users.id, id));
    return row ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const db = getDb();
    const [row] = await db.select().from(users).where(eq(users.email, email));
    return row ?? null;
  }

  async update(id: string, data: Partial<User>): Promise<User | null> {
    const db = getDb();
    const [updated] = await db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updated ?? null;
  }
}

export const userRepository = new UserRepository();
