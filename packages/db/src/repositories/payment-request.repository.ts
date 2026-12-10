/**
 * @lenspay/db
 * Payment request repository for LensPay.
 *
 * Tracks verified merchant-signed payment requests. Replay protection is
 * enforced via unique constraints on `request_id` and `nonce`.
 */

import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import {
  paymentRequests,
  type NewPaymentRequest,
  type PaymentRequest,
} from '../schema';

export class PaymentRequestRepository {
  async create(data: NewPaymentRequest): Promise<PaymentRequest> {
    const db = getDb();
    const [inserted] = await db.insert(paymentRequests).values(data).returning();
    return inserted;
  }

  async findByRequestId(requestId: string): Promise<PaymentRequest | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.requestId, requestId));
    return row ?? null;
  }

  async findByNonce(nonce: string): Promise<PaymentRequest | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.nonce, nonce));
    return row ?? null;
  }

  async markVerified(
    requestId: string,
    verifiedAt: Date,
    verifiedBy: string,
    keyIdUsed: string,
  ): Promise<PaymentRequest | null> {
    const db = getDb();
    const [updated] = await db
      .update(paymentRequests)
      .set({ verifiedAt, verifiedBy, keyIdUsed })
      .where(eq(paymentRequests.requestId, requestId))
      .returning();
    return updated ?? null;
  }

  async listByMerchant(merchantId: string): Promise<PaymentRequest[]> {
    const db = getDb();
    return db
      .select()
      .from(paymentRequests)
      .where(eq(paymentRequests.merchantId, merchantId));
  }
}

export const paymentRequestRepository = new PaymentRequestRepository();
