/**
 * @lenspay/db
 * Spending mandate repository for LensPay.
 *
 * Mandates define spending ceilings and validity windows for
 * merchant/user pairs. Used by the deterministic policy engine.
 */

import { and, eq } from 'drizzle-orm';
import { getDb } from '../db';
import {
  spendingMandates,
  type NewSpendingMandate,
  type SpendingMandate,
} from '../schema';

export class SpendingMandateRepository {
  async create(data: NewSpendingMandate): Promise<SpendingMandate> {
    const db = getDb();
    const [inserted] = await db.insert(spendingMandates).values(data).returning();
    return inserted;
  }

  async findActiveByMerchantAndUser(
    merchantId: string,
    userId: string,
    now: Date,
  ): Promise<SpendingMandate | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(spendingMandates)
      .where(
        and(
          eq(spendingMandates.merchantId, merchantId),
          eq(spendingMandates.userId, userId),
          eq(spendingMandates.status, 'active'),
        ),
      );
    if (!row) return null;
    // Check validity window in TypeScript for deterministic comparison
    const validFromMs = new Date(row.validFrom).getTime();
    const validToMs = new Date(row.validTo).getTime();
    const nowMs = now.getTime();
    if (nowMs < validFromMs || nowMs > validToMs) return null;
    return row;
  }

  async findByMandateId(mandateId: string): Promise<SpendingMandate | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(spendingMandates)
      .where(eq(spendingMandates.mandateId, mandateId));
    return row ?? null;
  }

  async revoke(mandateId: string): Promise<SpendingMandate | null> {
    const db = getDb();
    const [updated] = await db
      .update(spendingMandates)
      .set({ status: 'revoked', updatedAt: new Date() })
      .where(eq(spendingMandates.mandateId, mandateId))
      .returning();
    return updated ?? null;
  }
}

export const spendingMandateRepository = new SpendingMandateRepository();
