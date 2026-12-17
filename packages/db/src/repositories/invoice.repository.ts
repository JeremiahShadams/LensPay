/**
 * @lenspay/db
 * Invoice repository for LensPay.
 *
 * Tracks private invoice drafts owned by users. Drafts are not signed
 * or issued payment requests; they are private to the creating user.
 */

import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { invoices, type NewInvoice, type Invoice } from '../schema';

export class InvoiceRepository {
  async create(data: NewInvoice): Promise<Invoice> {
    const db = getDb();
    const [inserted] = await db.insert(invoices).values(data).returning();
    return inserted;
  }

  async findById(id: string): Promise<Invoice | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, id));
    return row ?? null;
  }

  async findByUser(userId: string): Promise<Invoice[]> {
    const db = getDb();
    return db
      .select()
      .from(invoices)
      .where(eq(invoices.userId, userId))
      .orderBy(desc(invoices.createdAt))
      .limit(50);
  }

  async updateStatus(id: string, status: Invoice['status']): Promise<Invoice | null> {
    const db = getDb();
    const [updated] = await db
      .update(invoices)
      .set({ status, updatedAt: new Date() })
      .where(eq(invoices.id, id))
      .returning();
    return updated ?? null;
  }

  async deleteById(id: string, userId: string): Promise<void> {
    const db = getDb();
    await db
      .delete(invoices)
      .where(
        and(
          eq(invoices.id, id),
          eq(invoices.userId, userId),
        ),
      );
  }
}

export const invoiceRepository = new InvoiceRepository();
