/**
 * @lenspay/db
 * Audit record repository for LensPay.
 *
 * Append-only records of sensitive operations. Used for compliance and
 * security auditing.
 */

import { getDb } from '../db';
import {
  auditRecords,
  type NewAuditRecord,
  type AuditRecord,
} from '../schema';

export class AuditRecordRepository {
  async create(data: NewAuditRecord): Promise<AuditRecord> {
    const db = getDb();
    const [inserted] = await db.insert(auditRecords).values(data).returning();
    return inserted;
  }

  async list(limit = 100): Promise<AuditRecord[]> {
    const db = getDb();
    return db
      .select()
      .from(auditRecords)
      .orderBy(auditRecords.createdAt)
      .limit(limit);
  }
}

export const auditRecordRepository = new AuditRecordRepository();
