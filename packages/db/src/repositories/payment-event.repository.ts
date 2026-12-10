/**
 * @lenspay/db
 * Payment event repository for LensPay.
 *
 * Records state transitions and significant events in the payment lifecycle.
 * Append-only; used for audit and reconciliation.
 */

import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import {
  paymentEvents,
  type NewPaymentEvent,
  type PaymentEvent,
} from '../schema';

export class PaymentEventRepository {
  async create(data: NewPaymentEvent): Promise<PaymentEvent> {
    const db = getDb();
    const [inserted] = await db.insert(paymentEvents).values(data).returning();
    return inserted;
  }

  async findByPaymentId(paymentId: string): Promise<PaymentEvent[]> {
    const db = getDb();
    return db
      .select()
      .from(paymentEvents)
      .where(eq(paymentEvents.paymentId, paymentId))
      .orderBy(paymentEvents.occurredAt);
  }
}

export const paymentEventRepository = new PaymentEventRepository();
