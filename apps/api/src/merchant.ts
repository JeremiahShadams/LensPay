/**
 * Merchant registry and signing-key management (local demo).
 *
 * In production this is backed by PostgreSQL with controlled key registration,
 * rotation, and revocation. Private keys never leave the merchant signing
 * service and are never returned to the browser or stored in the repo.
 */

import { generateKeyPair, exportPublicKeyPem, importPublicKeyPem, type KeyPair } from './signing';

export interface MerchantSigningKey {
  keyId: string;
  publicKeyPem: string;
  status: 'active' | 'revoked';
  validFrom: string;
  validTo: string;
}

export interface Merchant {
  merchantId: string;
  displayName: string;
  status: 'active' | 'inactive';
  verificationStatus: 'unverified' | 'verified';
  verificationEvidence?: string;
  supportedNetworks: string[];
  supportedAssets: Array<{ policyId: string; assetNameHex: string }>;
  keys: MerchantSigningKey[];
  createdAt: string;
  updatedAt: string;
}

export interface MerchantRegistry {
  getMerchant(merchantId: string): Merchant | undefined;
  getActiveKey(merchantId: string, keyId: string): MerchantSigningKey | undefined;
  isKeyValidAt(key: MerchantSigningKey, at: string): boolean;
}

export class InMemoryMerchantRegistry implements MerchantRegistry {
  private merchants = new Map<string, Merchant>();
  private keyPairs = new Map<string, KeyPair>(); // merchantId:keyId -> KeyPair (demo only)

  register(merchant: Merchant, keyPair?: KeyPair): void {
    this.merchants.set(merchant.merchantId, merchant);
    if (keyPair) {
      const activeKey = merchant.keys.find((k) => k.status === 'active');
      if (activeKey) {
        this.keyPairs.set(`${merchant.merchantId}:${activeKey.keyId}`, keyPair);
      }
    }
  }

  getMerchant(merchantId: string): Merchant | undefined {
    return this.merchants.get(merchantId);
  }

  getActiveKey(merchantId: string, keyId: string): MerchantSigningKey | undefined {
    const merchant = this.merchants.get(merchantId);
    if (!merchant) return undefined;
    const key = merchant.keys.find((k) => k.keyId === keyId);
    if (!key || key.status !== 'active') return undefined;
    return key;
  }

  isKeyValidAt(key: MerchantSigningKey, at: string): boolean {
    const t = new Date(at).getTime();
    return t >= new Date(key.validFrom).getTime() && t <= new Date(key.validTo).getTime();
  }

  getKeyPair(merchantId: string, keyId: string): KeyPair | undefined {
    return this.keyPairs.get(`${merchantId}:${keyId}`);
  }

  revokeKey(merchantId: string, keyId: string): boolean {
    const merchant = this.merchants.get(merchantId);
    if (!merchant) return false;
    const key = merchant.keys.find((k) => k.keyId === keyId);
    if (key) {
      key.status = 'revoked';
      return true;
    }
    return false;
  }

  listMerchants(): Merchant[] {
    return Array.from(this.merchants.values());
  }
}

export const merchantRegistry = new InMemoryMerchantRegistry();
