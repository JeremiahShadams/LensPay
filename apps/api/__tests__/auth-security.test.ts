import { describe, it, expect, beforeEach } from 'vitest';
import {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashSessionToken,
} from '../src/auth';
import { paymentRequestVerifier } from '../src/payment-requests';
import { merchantRegistry } from '../src/merchant';
import {
  generateKeyPair,
  exportPublicKeyPem,
  signPayload,
} from '../src/signing';
import type { MerchantSigningKey } from '../src/merchant';

describe('Password security', () => {
  it('hashes passwords with versioned format', () => {
    const hash = hashPassword('test-password-123');
    expect(hash).toMatch(/^v1:/);
    const parts = hash.split(':');
    expect(parts).toHaveLength(3);
  });

  it('rejects empty passwords', () => {
    expect(() => hashPassword('')).toThrow();
  });

  it('rejects passwords exceeding max length', () => {
    expect(() => hashPassword('a'.repeat(129))).toThrow();
  });

  it('verifies correct passwords with timing-safe comparison', () => {
    const hash = hashPassword('correct-password');
    expect(verifyPassword('correct-password', hash)).toBe(true);
  });

  it('rejects wrong passwords', () => {
    const hash = hashPassword('correct-password');
    expect(verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('rejects unknown hash versions', () => {
    expect(verifyPassword('password', 'v99:salt:hash')).toBe(false);
  });

  it('rejects malformed hashes', () => {
    expect(verifyPassword('password', 'not-a-hash')).toBe(false);
    expect(verifyPassword('password', 'v1:salt')).toBe(false);
  });
});

describe('Session token security', () => {
  it('generates cryptographically random tokens', () => {
    const token1 = generateSessionToken();
    const token2 = generateSessionToken();
    expect(token1).not.toBe(token2);
    expect(token1.length).toBe(64); // 32 bytes hex
    expect(/^[0-9a-f]+$/.test(token1)).toBe(true);
  });

  it('hashes session tokens consistently', () => {
    const token = 'abc123';
    const hash1 = hashSessionToken(token);
    const hash2 = hashSessionToken(token);
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(token);
    expect(hash1.length).toBe(64); // SHA-256 hex
  });
});

describe('Cross-user authorization', () => {
  function buildSignedRequest(
    overrides: Record<string, unknown> = {},
    tamper: Record<string, unknown> = {}
  ): Record<string, unknown> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
    const payload = {
      schemaVersion: 1,
      requestId: 'prq_test_001',
      merchantId: 'mer_demo_001',
      invoiceRef: 'INV-TEST-001',
      networkId: 'cardano:preprod',
      asset: {
        policyId: 'demo_policy_id',
        assetNameHex: 'demo_asset_name_hex',
        decimals: 6,
      },
      amountBaseUnits: '5000000',
      recipient: 'addr_test1qrtest',
      createdAt: now.toISOString(),
      expiresAt,
      nonce: 'nonce_test_001',
      merchantKeyId: 'mk_test_001',
      signature: '',
    };
    const signed = { ...payload, ...overrides };
    const kp = generateKeyPair();
    const publicKeyPem = exportPublicKeyPem(kp.publicKey);
    const key: MerchantSigningKey = {
      keyId: 'mk_test_001',
      publicKeyPem,
      status: 'active',
      validFrom: new Date(now.getTime() - 86400000).toISOString(),
      validTo: new Date(now.getTime() + 365 * 86400000).toISOString(),
    };
    merchantRegistry.register(
      {
        merchantId: 'mer_demo_001',
        displayName: 'Test Merchant',
        status: 'active',
        verificationStatus: 'verified',
        supportedNetworks: ['cardano:preprod'],
        supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
        keys: [key],
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      kp
    );
    const signature = signPayload(kp.privateKey, { ...signed, signature: undefined });
    return { ...signed, signature, ...tamper };
  }

  beforeEach(() => {
    merchantRegistry['merchants'].clear();
    paymentRequestVerifier['__resetReplayState']?.();
  });

  it('accepts a valid signed payment request', () => {
    const req = buildSignedRequest();
    const result = paymentRequestVerifier.verify(req);
    expect(result.ok).toBe(true);
  });

  it('rejects a tampered amount', () => {
    const req = buildSignedRequest({}, { amountBaseUnits: '999999999' });
    const result = paymentRequestVerifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('signature_invalid');
  });

  it('rejects a replayed nonce', () => {
    const req = buildSignedRequest();
    const v1 = paymentRequestVerifier.verify(req);
    expect(v1.ok).toBe(true);
    const v2 = paymentRequestVerifier.verify(req);
    expect(v2.ok).toBe(false);
    if (!v2.ok) expect(v2.reason).toBe('nonce_replayed');
  });

  it('rejects an expired request', () => {
    const now = new Date();
    const req = buildSignedRequest({ expiresAt: new Date(now.getTime() - 1000).toISOString() });
    const result = paymentRequestVerifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('request_expired');
  });

  it('rejects an unsupported network', () => {
    const req = buildSignedRequest({ networkId: 'cardano:mainnet' });
    const result = paymentRequestVerifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('network_unsupported');
  });

  it('rejects an unsupported asset', () => {
    const req = buildSignedRequest({
      asset: { policyId: 'other_policy', assetNameHex: 'other_asset', decimals: 6 },
    });
    const result = paymentRequestVerifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('asset_unsupported');
  });
});
