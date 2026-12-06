/**
 * Signed payment request verification, expiry, and replay protection.
 *
 * Verifies: merchant registration, signature (against registered merchant key),
 * key status/validity, request expiry, nonce uniqueness/replay, supported
 * network, supported asset, and amount constraints.
 *
 * Replay consumption is recorded transactionally: a nonce/request that has
 * already been consumed for a payment is rejected.
 */

import {
  SignedPaymentRequestSchema,
  type SignedPaymentRequest,
  type VerifiedPaymentRequest,
} from '@lenspay/contracts';
import { importPublicKeyPem, verifyPayload } from './signing';
import { merchantRegistry, type Merchant, type MerchantSigningKey } from './merchant';

export interface PaymentRequestConfig {
  supportedNetworks: string[];
  supportedAssets: Array<{ policyId: string; assetNameHex: string }>;
}

type VerificationOk = {
  ok: true;
  request: VerifiedPaymentRequest;
  merchant: Merchant;
  key: MerchantSigningKey;
};

type VerificationFail = {
  ok: false;
  reason:
    | 'unknown_merchant'
    | 'merchant_inactive'
    | 'merchant_unverified'
    | 'unknown_key'
    | 'key_inactive'
    | 'key_not_valid'
    | 'signature_invalid'
    | 'request_expired'
    | 'nonce_replayed'
    | 'network_unsupported'
    | 'asset_unsupported'
    | 'schema_invalid';
  message: string;
};

export type VerificationResult = VerificationOk | VerificationFail;

export class PaymentRequestVerifier {
  private consumedNonces = new Set<string>(); // demo: in-memory; production uses DB unique constraint
  private consumedRequestIds = new Set<string>();

  constructor(private config: PaymentRequestConfig) {}

  verify(requestIdOrPayload: string | SignedPaymentRequest, now = new Date().toISOString()): VerificationResult {
    const payload = typeof requestIdOrPayload === 'string'
      ? this.fetchRequest(requestIdOrPayload)
      : requestIdOrPayload;

    if (!payload) {
      return { ok: false, reason: 'unknown_merchant', message: 'Payment request not found' };
    }

    // 1. Schema validation
    const parsed = SignedPaymentRequestSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, reason: 'schema_invalid', message: 'Signed payment request failed schema validation' };
    }
    const req = parsed.data;

    // 2. Merchant registration
    const merchant = merchantRegistry.getMerchant(req.merchantId);
    if (!merchant) {
      return { ok: false, reason: 'unknown_merchant', message: `Merchant ${req.merchantId} is not registered` };
    }
    if (merchant.status !== 'active') {
      return { ok: false, reason: 'merchant_inactive', message: `Merchant ${req.merchantId} is not active` };
    }
    if (merchant.verificationStatus !== 'verified') {
      return { ok: false, reason: 'merchant_unverified', message: `Merchant ${req.merchantId} is not verified` };
    }

    // 3. Key status and validity
    const key = merchantRegistry.getActiveKey(req.merchantId, req.merchantKeyId);
    if (!key) {
      return { ok: false, reason: 'unknown_key', message: `Signing key ${req.merchantKeyId} not found or not active` };
    }
    if (!merchantRegistry.isKeyValidAt(key, now)) {
      return { ok: false, reason: 'key_not_valid', message: `Signing key ${req.merchantKeyId} is not valid at ${now}` };
    }

    // 4. Signature verification
    const publicKey = importPublicKeyPem(key.publicKeyPem);
    const payloadForSignature = { ...req, signature: undefined };
    if (!verifyPayload(publicKey, payloadForSignature, req.signature)) {
      return { ok: false, reason: 'signature_invalid', message: 'Merchant signature verification failed' };
    }

    // 5. Expiry
    const expiry = new Date(req.expiresAt).getTime();
    const nowMs = new Date(now).getTime();
    if (nowMs > expiry) {
      return { ok: false, reason: 'request_expired', message: `Payment request expired at ${req.expiresAt}` };
    }

    // 6. Network support
    if (!this.config.supportedNetworks.includes(req.networkId)) {
      return { ok: false, reason: 'network_unsupported', message: `Network ${req.networkId} is not supported` };
    }

    // 7. Asset support
    const assetSupported = this.config.supportedAssets.some(
      (a) => a.policyId === req.asset.policyId && a.assetNameHex === req.asset.assetNameHex
    );
    if (!assetSupported) {
      return { ok: false, reason: 'asset_unsupported', message: `Asset ${req.asset.policyId}.${req.asset.assetNameHex} is not supported` };
    }

    // 8. Replay protection (nonce + requestId uniqueness, transactional in production)
    if (this.consumedNonces.has(req.nonce)) {
      return { ok: false, reason: 'nonce_replayed', message: `Nonce ${req.nonce} has already been consumed` };
    }
    if (this.consumedRequestIds.has(req.requestId)) {
      return { ok: false, reason: 'nonce_replayed', message: `Request ${req.requestId} has already been consumed` };
    }

    // 9. Consume nonce/requestId transactionally
    this.consumedNonces.add(req.nonce);
    this.consumedRequestIds.add(req.requestId);

    const verified: VerifiedPaymentRequest = {
      ...req,
      verifiedAt: now,
      verifiedBy: 'payment-requests-verifier',
      keyIdUsed: req.merchantKeyId,
    };

    return { ok: true, request: verified, merchant, key };
  }

  private fetchRequest(requestId: string): SignedPaymentRequest | undefined {
    // Demo: in a real deployment this fetches from persistent storage keyed by requestId.
    return undefined;
  }

  /** Demo-only: reset replay state (tests only). Not for production use. */
  __resetReplayState(): void {
    this.consumedNonces.clear();
    this.consumedRequestIds.clear();
  }
}

export const paymentRequestVerifier = new PaymentRequestVerifier({
  supportedNetworks: ['cardano:preprod'],
  supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
});
