/**
 * @lenspay/db
 * Account repository for LensPay.
 *
 * Links users to external authentication providers (e.g. email/password).
 */

import { and, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { accounts, type NewAccount, type Account } from '../schema';

export class AccountRepository {
  async create(data: NewAccount): Promise<Account> {
    const db = getDb();
    const [inserted] = await db.insert(accounts).values(data).returning();
    return inserted;
  }

  async findByUserAndProvider(
    userId: string,
    providerId: string,
  ): Promise<Account | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          eq(accounts.providerId, providerId),
        ),
      );
    return row ?? null;
  }

  async findByAccountId(
    accountId: string,
    providerId: string,
  ): Promise<Account | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(accounts)
      .where(
        and(
          eq(accounts.accountId, accountId),
          eq(accounts.providerId, providerId),
        ),
      );
    return row ?? null;
  }
}

export const accountRepository = new AccountRepository();
