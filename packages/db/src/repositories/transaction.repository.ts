/**
 * @lenspay/db
 * Transaction repository for LensPay.
 *
 * Tracks chain transactions submitted for payment intents, including
 * confirmation status and observed on-chain outputs.
 */

import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import {
  transactions,
  type NewTransaction,
  type Transaction,
} from '../schema';

export class TransactionRepository {
  async create(data: NewTransaction): Promise<Transaction> {
    const db = getDb();
    const [inserted] = await db.insert(transactions).values(data).returning();
    return inserted;
  }

  async findByPaymentId(paymentId: string): Promise<Transaction | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.paymentId, paymentId));
    return row ?? null;
  }

  async findByTxId(txId: string): Promise<Transaction | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.txId, txId));
    return row ?? null;
  }

  async updateStatus(
    txId: string,
    status: Transaction['status'],
    confirmations: number,
    confirmedAt?: Date,
  ): Promise<Transaction | null> {
    const db = getDb();
    const [updated] = await db
      .update(transactions)
      .set({
        status,
        confirmations,
        confirmedAt: confirmedAt ?? null,
        updatedAt: new Date(),
      })
      .where(eq(transactions.txId, txId))
      .returning();
    return updated ?? null;
  }
}

export const transactionRepository = new TransactionRepository();
