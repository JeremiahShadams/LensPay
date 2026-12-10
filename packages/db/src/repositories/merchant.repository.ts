/**
 * @lenspay/db
 * Merchant repository for LensPay.
 *
 * Provides repository operations for merchants and signing keys.
 */

import { and, eq } from 'drizzle-orm';
import { getDb } from '../db';
import {
  merchants,
  merchantSigningKeys,
  type NewMerchant,
  type NewMerchantSigningKey,
  type Merchant,
  type MerchantSigningKey,
} from '../schema';

export class MerchantRepository {
  async create(data: NewMerchant): Promise<Merchant> {
    const db = getDb();
    const [inserted] = await db.insert(merchants).values(data).returning();
    return inserted;
  }

  async findByMerchantId(merchantId: string): Promise<Merchant | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(merchants)
      .where(eq(merchants.merchantId, merchantId));
    return row ?? null;
  }

  async updateStatus(merchantId: string, status: Merchant['status']): Promise<Merchant | null> {
    const db = getDb();
    const [updated] = await db
      .update(merchants)
      .set({ status, updatedAt: new Date() })
      .where(eq(merchants.merchantId, merchantId))
      .returning();
    return updated ?? null;
  }

  async list(): Promise<Merchant[]> {
    const db = getDb();
    return db.select().from(merchants);
  }
}

export class MerchantSigningKeyRepository {
  async create(data: NewMerchantSigningKey): Promise<MerchantSigningKey> {
    const db = getDb();
    const [inserted] = await db
      .insert(merchantSigningKeys)
      .values(data)
      .returning();
    return inserted;
  }

  async findActiveByMerchantAndKey(
    merchantId: string,
    keyId: string,
  ): Promise<MerchantSigningKey | null> {
    const db = getDb();
    const [row] = await db
      .select()
      .from(merchantSigningKeys)
      .where(
        and(
          eq(merchantSigningKeys.merchantId, merchantId),
          eq(merchantSigningKeys.keyId, keyId),
          eq(merchantSigningKeys.status, 'active'),
        ),
      );
    return row ?? null;
  }

  async findByMerchant(merchantId: string): Promise<MerchantSigningKey[]> {
    const db = getDb();
    return db
      .select()
      .from(merchantSigningKeys)
      .where(eq(merchantSigningKeys.merchantId, merchantId));
  }

  async revoke(merchantId: string, keyId: string): Promise<MerchantSigningKey | null> {
    const db = getDb();
    const [updated] = await db
      .update(merchantSigningKeys)
      .set({ status: 'revoked' })
      .where(
        and(
          eq(merchantSigningKeys.merchantId, merchantId),
          eq(merchantSigningKeys.keyId, keyId),
        ),
      )
      .returning();
    return updated ?? null;
  }
}

export const merchantRepository = new MerchantRepository();
export const merchantSigningKeyRepository = new MerchantSigningKeyRepository();
