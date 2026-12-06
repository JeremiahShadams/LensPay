import { describe, it, expect } from 'vitest';
import {
  SignedPaymentRequestSchema,
  type SignedPaymentRequest,
  AssetIdSchema,
  type AssetId,
  InvoiceExtractionSchema,
  type InvoiceExtraction,
  PaymentStateSchema,
  type PaymentState,
} from '../src/index';

describe('SignedPaymentRequestSchema', () => {
  const validRequest: SignedPaymentRequest = {
    schemaVersion: 1,
    requestId: 'prq_opaque_random_id',
    merchantId: 'mer_demo_001',
    invoiceRef: 'INV-2026-1042',
    networkId: 'cardano:preprod',
    asset: {
      policyId: 'verified_policy_id',
      assetNameHex: 'verified_asset_name_hex',
      decimals: 6,
    },
    amountBaseUnits: '12500000',
    recipient: 'addr_test1...',
    createdAt: '2026-12-06T10:00:00Z',
    expiresAt: '2026-12-06T11:00:00Z',
    nonce: 'unique_random_nonce',
    merchantKeyId: 'mk_2026_01',
    signature: 'base64_signature',
  };

  it('accepts a valid signed payment request', () => {
    const result = SignedPaymentRequestSchema.safeParse(validRequest);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.amountBaseUnits).toBe('12500000');
      expect(result.data.asset.decimals).toBe(6);
    }
  });

  it('rejects non-integer amountBaseUnits', () => {
    const bad = { ...validRequest, amountBaseUnits: '12.5' };
    const result = SignedPaymentRequestSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it('rejects missing signature', () => {
    const bad = { ...validRequest, signature: '' };
    const result = SignedPaymentRequestSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it('rejects missing nonce', () => {
    const bad = { ...validRequest, nonce: '' };
    const result = SignedPaymentRequestSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it('rejects expired-before-created ordering is not enforced by schema (checked server-side)', () => {
    // Schema validates shape only; temporal ordering is enforced by policy/verification layer.
    const result = SignedPaymentRequestSchema.safeParse(validRequest);
    expect(result.success).toBe(true);
  });
});

describe('AssetIdSchema', () => {
  const validAsset: AssetId = {
    network: 'cardano:preprod',
    policyId: 'verified_policy_id',
    assetNameHex: 'verified_asset_name_hex',
    decimals: 6,
  };

  it('accepts a valid asset identity', () => {
    expect(AssetIdSchema.safeParse(validAsset).success).toBe(true);
  });

  it('rejects missing policyId', () => {
    expect(AssetIdSchema.safeParse({ ...validAsset, policyId: '' }).success).toBe(false);
  });

  it('rejects negative decimals', () => {
    expect(AssetIdSchema.safeParse({ ...validAsset, decimals: -1 }).success).toBe(false);
  });

  it('rejects decimals over 18', () => {
    expect(AssetIdSchema.safeParse({ ...validAsset, decimals: 19 }).success).toBe(false);
  });
});

describe('InvoiceExtractionSchema', () => {
  const validExtraction: InvoiceExtraction = {
    captureId: 'cap_opaque_id',
    documentType: 'invoice',
    fields: {
      merchantName: { value: 'Demo Merchant', confidence: 0.97, source: 'ocr' },
      invoiceRef: { value: 'INV-2026-1042', confidence: 0.99, source: 'ocr' },
      total: { value: '12.50', currency: 'USD', confidence: 0.95, source: 'ocr' },
    },
    qrRequestId: 'prq_opaque_random_id',
    unresolvedFields: [],
    requiresHumanReview: false,
  };

  it('accepts a valid extraction', () => {
    expect(InvoiceExtractionSchema.safeParse(validExtraction).success).toBe(true);
  });

  it('requires captureId', () => {
    const bad = { ...validExtraction, captureId: '' };
    expect(InvoiceExtractionSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects confidence outside [0,1]', () => {
    const bad = {
      ...validExtraction,
      fields: {
        ...validExtraction.fields,
        merchantName: { value: 'Demo Merchant', confidence: 1.5, source: 'ocr' },
      },
    };
    expect(InvoiceExtractionSchema.safeParse(bad).success).toBe(false);
  });

  it('marks requiresHumanReview when true', () => {
    const review = { ...validExtraction, requiresHumanReview: true, unresolvedFields: ['total'] };
    expect(InvoiceExtractionSchema.safeParse(review).success).toBe(true);
    expect(review.requiresHumanReview).toBe(true);
  });
});

describe('PaymentStateSchema', () => {
  const validStates: PaymentState[] = [
    'CREATED', 'CAPTURED', 'EXTRACTED', 'VERIFIED', 'PROPOSED', 'AWAITING_AUTHORIZATION',
    'AUTHORIZED', 'SUBMITTED', 'CONFIRMING', 'SETTLED',
    'REJECTED', 'EXPIRED', 'CANCELLED', 'FAILED', 'REQUIRES_REVIEW', 'RECONCILIATION_REQUIRED',
  ];

  it('accepts all defined payment states', () => {
    for (const state of validStates) {
      expect(PaymentStateSchema.safeParse(state).success).toBe(true);
    }
  });

  it('rejects arbitrary state strings', () => {
    expect(PaymentStateSchema.safeParse('PAID').success).toBe(false);
    expect(PaymentStateSchema.safeParse('settled').success).toBe(false);
  });
});
