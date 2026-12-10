/**
 * @lenspay/db
 * Upload metadata repository for LensPay.
 *
 * Tracks uploaded invoice/image captures privately; binaries live in object
 * storage, only metadata and a storage key are stored here.
 */

import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import {
  uploadMetadata,
  type NewUploadMetadata,
  type UploadMetadata,
} from '../schema';

export class UploadRepository {
  async create(data: NewUploadMetadata): Promise<UploadMetadata> {
    const db = getDb();
    const [inserted] = await db.insert(uploadMetadata).values(data).returning();
    return inserted;
  }

  async findByCaptureId(captureId: string): Promise<UploadMetadata | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(uploadMetadata)
      .where(eq(uploadMetadata.captureId, captureId));
    return row ?? null;
  }

  async updateStatus(
    captureId: string,
    status: UploadMetadata['status'],
  ): Promise<UploadMetadata | null> {
    const db = getDb();
    const [updated] = await db
      .update(uploadMetadata)
      .set({ status, updatedAt: new Date() })
      .where(eq(uploadMetadata.captureId, captureId))
      .returning();
    return updated ?? null;
  }

  async updateMimeAndSize(
    captureId: string,
    mimeType: string,
    sizeBytes: number,
  ): Promise<UploadMetadata | null> {
    const db = getDb();
    const [updated] = await db
      .update(uploadMetadata)
      .set({ mimeType, sizeBytes, updatedAt: new Date() })
      .where(eq(uploadMetadata.captureId, captureId))
      .returning();
    return updated ?? null;
  }

  async listByUser(userId: string): Promise<UploadMetadata[]> {
    const db = getDb();
    return db
      .select()
      .from(uploadMetadata)
      .where(eq(uploadMetadata.userId, userId));
  }
}

export const uploadRepository = new UploadRepository();
