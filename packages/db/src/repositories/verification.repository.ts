/**
 * @lenspay/db
 * Verification repository for LensPay.
 *
 * Tracks email verification and password-reset tokens with expiry.
 */

import { and, eq } from 'drizzle-orm';
import { getDb } from '../db';
import { verifications, type NewVerification, type Verification } from '../schema';

export class VerificationRepository {
  async create(data: NewVerification): Promise<Verification> {
    const db = getDb();
    const [inserted] = await db.insert(verifications).values(data).returning();
    return inserted;
  }

  async findByIdentifierAndValue(
    identifier: string,
    value: string,
  ): Promise<Verification | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(verifications)
      .where(
        and(
          eq(verifications.identifier, identifier),
          eq(verifications.value, value),
        ),
      );
    return row ?? null;
  }

  async deleteById(id: string): Promise<void> {
    const db = getDb();
    await db.delete(verifications).where(eq(verifications.id, id));
  }
}

export const verificationRepository = new VerificationRepository();
