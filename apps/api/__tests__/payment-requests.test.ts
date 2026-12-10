import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateKeyPair,
  exportPublicKeyPem,
  signPayload,
} from '../src/signing';
import { merchantRegistry } from '../src/merchant';
import { PaymentRequestVerifier } from '../src/payment-requests';
import { type MerchantSigningKey } from '../src/merchant';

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
  // Apply pre-sign overrides so they are covered by the signature.
  const signed = { ...payload, ...overrides };
  // Register a merchant with a fresh key pair (the verifier uses the global registry).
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
  const result = { ...signed, signature };
  // Apply post-sign tampering so tampered values break the signature.
  return { ...result, ...tamper };
}

describe('PaymentRequestVerifier', () => {
  beforeEach(() => {
    // Reset the global registry and verifier replay state between tests
    merchantRegistry['merchants'].clear();
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    (verifier as any).__resetReplayState();
  });

  it('accepts a valid signed payment request', () => {
    const req = buildSignedRequest();
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    const result = verifier.verify(req);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.request.requestId).toBe('prq_test_001');
      expect(result.request.amountBaseUnits).toBe('5000000');
    }
  });

  it('rejects a tampered amount (signature invalid)', () => {
    const req = buildSignedRequest({}, { amountBaseUnits: '999999999' });
    // Re-sign is not done, so signature no longer matches
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    const result = verifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('signature_invalid');
    }
  });

  it('rejects an expired request', () => {
    const now = new Date();
    const expired = buildSignedRequest({
      expiresAt: new Date(now.getTime() - 1000).toISOString(),
    });
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    const result = verifier.verify(expired);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('request_expired');
    }
  });

  it('rejects a replayed nonce', () => {
    const req = buildSignedRequest();
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    const first = verifier.verify(req);
    expect(first.ok).toBe(true);
    const second = verifier.verify(req);
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.reason).toBe('nonce_replayed');
    }
  });

  it('rejects an unknown merchant', () => {
    const req = buildSignedRequest({ merchantId: 'mer_unknown' });
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    const result = verifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('unknown_merchant');
    }
  });

  it('rejects an unsupported network', () => {
    const req = buildSignedRequest({ networkId: 'cardano:mainnet' });
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    const result = verifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('network_unsupported');
    }
  });

  it('rejects an unsupported asset', () => {
    const req = buildSignedRequest({
      asset: { policyId: 'other_policy', assetNameHex: 'other_asset', decimals: 6 },
    });
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    const result = verifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('asset_unsupported');
    }
  });

  it('rejects an invalid signature', () => {
    const req = buildSignedRequest({}, { signature: 'invalid_signature' });
    const verifier = new PaymentRequestVerifier({
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
    });
    const result = verifier.verify(req);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('signature_invalid');
    }
  });
});
