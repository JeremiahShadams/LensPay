import { describe, it, expect } from 'vitest';
import {
  type AssetId,
  type NetworkId,
  evaluatePayment,
  type Mandate,
  type PolicyConfig,
  type PolicyContext,
  type SpendingLimits,
  compareBaseUnits,
  addBaseUnits,
  assertValidTransition,
} from '../src/index';

const NETWORK: NetworkId = 'cardano:preprod';
const ASSET: AssetId = {
  network: 'cardano:preprod',
  policyId: 'demo_policy_id',
  assetNameHex: 'demo_asset_name_hex',
  decimals: 6,
};

const CONFIG: PolicyConfig = {
  supportedNetworks: [NETWORK],
  supportedAssets: [ASSET],
  defaultLimits: {
    maxPaymentBaseUnits: '10000000', // 10 units
    cumulativeBudgetBaseUnits: '50000000', // 50 units
  },
};

function baseRequest(overrides: Record<string, unknown> = {}): any {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
  return {
    schemaVersion: 1,
    requestId: 'prq_test_001',
    merchantId: 'mer_demo_001',
    invoiceRef: 'INV-TEST-001',
    networkId: NETWORK,
    asset: { ...ASSET },
    amountBaseUnits: '5000000', // 5 units
    recipient: 'addr_test1qrtest',
    createdAt: now.toISOString(),
    expiresAt,
    nonce: 'nonce_test_001',
    merchantKeyId: 'mk_test_001',
    signature: 'sig',
    verifiedAt: now.toISOString(),
    verifiedBy: 'test',
    keyIdUsed: 'mk_test_001',
    ...overrides,
  };
}

function activeMandate(overrides: Record<string, unknown> = {}): Mandate {
  const now = new Date();
  return {
    mandateId: 'mandate_001',
    status: 'active',
    validFrom: new Date(now.getTime() - 86400000).toISOString(),
    validTo: new Date(now.getTime() + 365 * 86400000).toISOString(),
    limits: {
      maxPaymentBaseUnits: '10000000',
      cumulativeBudgetBaseUnits: '50000000',
    },
    ...overrides,
  };
}

function context(overrides: Record<string, unknown> = {}): PolicyContext {
  const now = new Date().toISOString();
  return {
    request: baseRequest(),
    now,
    cumulativeSpentBaseUnits: '0',
    mandate: activeMandate(),
    config: CONFIG,
    ...overrides,
  };
}

describe('evaluatePayment', () => {
  it('returns ALLOW_USER_APPROVAL for a valid in-limit request', () => {
    const result = evaluatePayment(context());
    expect(result.decision).toBe('ALLOW_USER_APPROVAL');
    expect(result.reasonCode).toBe('OK');
  });

  it('denies exactly-at-limit? No — at limit is allowed', () => {
    const result = evaluatePayment(
      context({ request: baseRequest({ amountBaseUnits: '10000000' }) })
    );
    expect(result.decision).toBe('ALLOW_USER_APPROVAL');
  });

  it('denies one unit over per-payment limit', () => {
    const result = evaluatePayment(
      context({ request: baseRequest({ amountBaseUnits: '10000001' }) })
    );
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('AMOUNT_OVER_LIMIT');
  });

  it('denies when cumulative budget exceeded', () => {
    const result = evaluatePayment(
      context({
        cumulativeSpentBaseUnits: '46000000',
        request: baseRequest({ amountBaseUnits: '5000000' }),
      })
    );
    // 46M + 5M = 51M > 50M budget
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('CUMULATIVE_BUDGET_EXCEEDED');
  });

  it('denies when cumulative budget exactly at limit (allowed)', () => {
    const result = evaluatePayment(
      context({
        cumulativeSpentBaseUnits: '45000000',
        request: baseRequest({ amountBaseUnits: '5000000' }),
      })
    );
    // 45M + 5M = 50M == budget → allowed
    expect(result.decision).toBe('ALLOW_USER_APPROVAL');
  });

  it('denies expired request', () => {
    const result = evaluatePayment(
      context({
        request: baseRequest({
          expiresAt: new Date(Date.now() - 1000).toISOString(),
        }),
      })
    );
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('REQUEST_EXPIRED');
  });

  it('denies revoked mandate', () => {
    const result = evaluatePayment(
      context({ mandate: activeMandate({ status: 'revoked' }) })
    );
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('MANDATE_NOT_ACTIVE');
  });

  it('denies missing mandate', () => {
    const result = evaluatePayment(context({ mandate: undefined }));
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('MANDATE_MISSING');
  });

  it('denies unsupported network', () => {
    const result = evaluatePayment(
      context({ request: baseRequest({ networkId: 'cardano:mainnet' }) })
    );
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('NETWORK_UNSUPPORTED');
  });

  it('denies unsupported asset', () => {
    const result = evaluatePayment(
      context({
        request: baseRequest({
          asset: {
            network: 'cardano:preprod',
            policyId: 'other_policy',
            assetNameHex: 'other_asset',
            decimals: 6,
          },
        }),
      })
    );
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('ASSET_UNSUPPORTED');
  });

  it('denies invalid amount (non-integer string)', () => {
    const result = evaluatePayment(
      context({ request: baseRequest({ amountBaseUnits: '12.5' }) })
    );
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('INVALID_AMOUNT');
  });

  it('mandate outside validity window is denied', () => {
    const now = new Date();
    const result = evaluatePayment(
      context({
        now: new Date(now.getTime() + 2 * 365 * 86400000).toISOString(), // 2 years in future
        mandate: activeMandate(),
      })
    );
    expect(result.decision).toBe('DENY');
    expect(result.reasonCode).toBe('MANDATE_OUTSIDE_VALIDITY');
  });
});

describe('compareBaseUnits', () => {
  it('compares base unit strings correctly', () => {
    expect(compareBaseUnits('5', '10')).toBe(-1);
    expect(compareBaseUnits('10', '10')).toBe(0);
    expect(compareBaseUnits('10', '5')).toBe(1);
  });
});

describe('addBaseUnits', () => {
  it('adds base unit strings without floating point', () => {
    expect(addBaseUnits('1000000', '2000000')).toBe('3000000');
    expect(addBaseUnits('999999999999999', '1')).toBe('1000000000000000');
  });
});

describe('assertValidTransition', () => {
  it('allows CREATED → CAPTURED', () => {
    expect(() => assertValidTransition('CREATED', 'CAPTURED')).not.toThrow();
  });

  it('rejects CREATED → SETTLED (skipping states)', () => {
    expect(() => assertValidTransition('CREATED', 'SETTLED')).toThrow();
  });

  it('rejects SETTLED → anything (terminal)', () => {
    expect(() => assertValidTransition('SETTLED', 'CONFIRMING')).toThrow();
  });
});
