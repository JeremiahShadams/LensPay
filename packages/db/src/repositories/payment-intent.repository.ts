/**
 * @lenspay/db
 * Payment intent repository for LensPay.
 *
 * Tracks the application-level payment lifecycle and idempotency keys.
 * Idempotency keys are unique to prevent duplicate payment creation.
 */

import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import {
  paymentIntents,
  type NewPaymentIntent,
  type PaymentIntent,
} from '../schema';

export class PaymentIntentRepository {
  async create(data: NewPaymentIntent): Promise<PaymentIntent> {
    const db = getDb();
    const [inserted] = await db.insert(paymentIntents).values(data).returning();
    return inserted;
  }

  async findByPaymentId(paymentId: string): Promise<PaymentIntent | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(paymentIntents)
      .where(eq(paymentIntents.paymentId, paymentId));
    return row ?? null;
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<PaymentIntent | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(paymentIntents)
      .where(eq(paymentIntents.idempotencyKey, idempotencyKey));
    return row ?? null;
  }

  async updateState(
    paymentId: string,
    state: PaymentIntent['state'],
  ): Promise<PaymentIntent | null> {
    const db = getDb();
    const [updated] = await db
      .update(paymentIntents)
      .set({ state, updatedAt: new Date() })
      .where(eq(paymentIntents.paymentId, paymentId))
      .returning();
    return updated ?? null;
  }

  async findByUser(userId: string): Promise<PaymentIntent[]> {
    const db = getDb();
    return db.select().from(paymentIntents).where(eq(paymentIntents.userId, userId));
  }
}

export const paymentIntentRepository = new PaymentIntentRepository();
