/**
 * Deterministic spending-policy engine for LensPay.
 *
 * Evaluates merchant, asset, network, amount, budget, expiry and
 * authorization rules outside the model. Returns one of three decisions:
 *
 *   ALLOW_USER_APPROVAL — the request passes all policy checks and may be
 *     proposed to the user for wallet approval (MVP path).
 *   DENY — the request is rejected and must not be proposed.
 *   REQUIRES_REVIEW — the request needs human review before it can be
 *     proposed (e.g. policy not configured, over budget, unusual amount).
 *
 * All amounts are compared as integer base-unit strings; no JavaScript
 * floating-point arithmetic is used for money (AGENTS.md Section 8).
 *
 * The engine is pure: given the same inputs it always produces the same
 * decision. It has no side effects and does not perform chain queries.
 */

import type { VerifiedPaymentRequest } from '@lenspay/contracts';
import { canTransition } from './payment-state';

export type PolicyDecision = 'ALLOW_USER_APPROVAL' | 'DENY' | 'REQUIRES_REVIEW';

export interface PolicyEvaluation {
  decision: PolicyDecision;
  reasonCode: string;
  reasonMessage: string;
  evaluatedAt: string;
}

export interface SpendingLimits {
  /** Maximum amount for a single payment, in base units. */
  maxPaymentBaseUnits: string;
  /** Cumulative spending ceiling, in base units. */
  cumulativeBudgetBaseUnits: string;
}

export interface PolicyConfig {
  /** Networks the application is allowed to pay on. */
  supportedNetworks: string[];
  /** Assets the application is allowed to pay. */
  supportedAssets: Array<{
    network: string;
    policyId: string;
    assetNameHex: string;
    decimals: number;
  }>;
  /** Default spending limits applied when no mandate overrides them. */
  defaultLimits: SpendingLimits;
}

export interface Mandate {
  mandateId: string;
  status: 'active' | 'revoked';
  validFrom: string;
  validTo: string;
  limits: SpendingLimits;
}

export interface PolicyContext {
  /** The verified, merchant-signed payment request. */
  request: VerifiedPaymentRequest;
  /** Current time (ISO string) for expiry and mandate validity recheck. */
  now: string;
  /** Cumulative amount already spent by the user in the current period,
   *  in base units. */
  cumulativeSpentBaseUnits: string;
  /** Policy configuration. */
  config: PolicyConfig;
  /** Optional active spending mandate for the merchant/user pair. When
   *  absent, {@link config.defaultLimits} are applied. When explicitly
   *  set to undefined, the request is denied with MANDATE_MISSING. */
  mandate?: Mandate;
}

function isNonNegativeIntegerString(value: unknown): value is string {
  return typeof value === 'string' && /^\d+$/.test(value);
}

/** Compare two base-unit amount strings. Returns -1, 0, or 1. */
export function compareBaseUnits(a: string, b: string): number {
  if (!isNonNegativeIntegerString(a) || !isNonNegativeIntegerString(b)) {
    throw new Error('compareBaseUnits requires non-negative integer strings');
  }
  const bigA = BigInt(a);
  const bigB = BigInt(b);
  if (bigA < bigB) return -1;
  if (bigA > bigB) return 1;
  return 0;
}

/** Add two base-unit amount strings without floating point. */
export function addBaseUnits(a: string, b: string): string {
  if (!isNonNegativeIntegerString(a) || !isNonNegativeIntegerString(b)) {
    throw new Error('addBaseUnits requires non-negative integer strings');
  }
  return (BigInt(a) + BigInt(b)).toString();
}

/** Assert that a payment state transition is permitted; throws otherwise. */
export function assertValidTransition(from: string, to: string): void {
  if (!canTransition(from as any, to as any)) {
    throw new Error(`Invalid payment state transition: ${from} → ${to}`);
  }
}

function effectiveLimits(
  mandate: Mandate | undefined,
  config: PolicyConfig,
): SpendingLimits {
  if (
    mandate &&
    isNonNegativeIntegerString(mandate.limits.maxPaymentBaseUnits) &&
    isNonNegativeIntegerString(mandate.limits.cumulativeBudgetBaseUnits)
  ) {
    return mandate.limits;
  }
  return config.defaultLimits;
}

/**
 * Evaluate a verified payment request against deterministic spending policy.
 *
 * Rechecks critical conditions immediately before a proposal is made, as
 * required by AGENTS.md Section 9.
 *
 * When no mandate is present in the context, {@link config.defaultLimits}
 * are applied. When a mandate is explicitly set to `undefined`, the request
 * is denied with `MANDATE_MISSING`.
 */
export function evaluatePayment(context: PolicyContext): PolicyEvaluation {
  const { request, now, cumulativeSpentBaseUnits, config, mandate } = context;
  const nowMs = new Date(now).getTime();
  const hasMandate = 'mandate' in context;

  // Mandate handling: absent → use default limits; explicitly undefined → deny.
  let limits: SpendingLimits;
  if (!hasMandate) {
    limits = config.defaultLimits;
  } else if (!mandate) {
    return {
      decision: 'DENY',
      reasonCode: 'MANDATE_MISSING',
      reasonMessage: 'No active spending mandate for this merchant and user',
      evaluatedAt: now,
    };
  } else {
    // Mandate must be active.
    if (mandate.status !== 'active') {
      return {
        decision: 'DENY',
        reasonCode: 'MANDATE_NOT_ACTIVE',
        reasonMessage: `Mandate ${mandate.mandateId} is not active`,
        evaluatedAt: now,
      };
    }

    // Mandate validity window.
    const validFromMs = new Date(mandate.validFrom).getTime();
    const validToMs = new Date(mandate.validTo).getTime();
    if (
      Number.isNaN(validFromMs) ||
      Number.isNaN(validToMs) ||
      nowMs < validFromMs ||
      nowMs > validToMs
    ) {
      return {
        decision: 'DENY',
        reasonCode: 'MANDATE_OUTSIDE_VALIDITY',
        reasonMessage: `Mandate ${mandate.mandateId} is not valid at ${now}`,
        evaluatedAt: now,
      };
    }

    limits = mandate.limits;
  }

  // Network must be supported.
  if (!config.supportedNetworks.includes(request.networkId)) {
    return {
      decision: 'DENY',
      reasonCode: 'NETWORK_UNSUPPORTED',
      reasonMessage: `Network ${request.networkId} is not supported`,
      evaluatedAt: now,
    };
  }

  // Asset must be supported (match on network, policyId and assetNameHex).
  const assetSupported = config.supportedAssets.some(
    (a) =>
      a.network === request.asset.network &&
      a.policyId === request.asset.policyId &&
      a.assetNameHex === request.asset.assetNameHex,
  );
  if (!assetSupported) {
    return {
      decision: 'DENY',
      reasonCode: 'ASSET_UNSUPPORTED',
      reasonMessage: `Asset ${request.asset.policyId}.${request.asset.assetNameHex} is not supported`,
      evaluatedAt: now,
    };
  }

  // Amount must be a non-negative integer string and positive.
  if (!isNonNegativeIntegerString(request.amountBaseUnits)) {
    return {
      decision: 'DENY',
      reasonCode: 'INVALID_AMOUNT',
      reasonMessage: 'amountBaseUnits must be a non-negative integer string',
      evaluatedAt: now,
    };
  }
  if (compareBaseUnits(request.amountBaseUnits, '0') <= 0) {
    return {
      decision: 'DENY',
      reasonCode: 'INVALID_AMOUNT',
      reasonMessage: 'Payment amount must be greater than zero',
      evaluatedAt: now,
    };
  }

  // Expiry recheck (independent of the payment-requests verifier).
  const expiryMs = new Date(request.expiresAt).getTime();
  if (Number.isNaN(expiryMs) || nowMs > expiryMs) {
    return {
      decision: 'DENY',
      reasonCode: 'REQUEST_EXPIRED',
      reasonMessage: `Payment request expired at ${request.expiresAt}`,
      evaluatedAt: now,
    };
  }

  // Per-payment amount ceiling.
  if (!isNonNegativeIntegerString(limits.maxPaymentBaseUnits)) {
    return {
      decision: 'REQUIRES_REVIEW',
      reasonCode: 'POLICY_MISCONFIGURED',
      reasonMessage: 'No valid per-payment amount ceiling configured',
      evaluatedAt: now,
    };
  }
  if (compareBaseUnits(request.amountBaseUnits, limits.maxPaymentBaseUnits) > 0) {
    return {
      decision: 'DENY',
      reasonCode: 'AMOUNT_OVER_LIMIT',
      reasonMessage: `Amount ${request.amountBaseUnits} exceeds limit ${limits.maxPaymentBaseUnits} base units`,
      evaluatedAt: now,
    };
  }

  // Cumulative budget check.
  if (!isNonNegativeIntegerString(cumulativeSpentBaseUnits)) {
    return {
      decision: 'REQUIRES_REVIEW',
      reasonCode: 'POLICY_MISCONFIGURED',
      reasonMessage: 'cumulativeSpentBaseUnits must be a non-negative integer string',
      evaluatedAt: now,
    };
  }
  const cumulativeAfter = addBaseUnits(cumulativeSpentBaseUnits, request.amountBaseUnits);
  if (!isNonNegativeIntegerString(limits.cumulativeBudgetBaseUnits)) {
    return {
      decision: 'REQUIRES_REVIEW',
      reasonCode: 'POLICY_MISCONFIGURED',
      reasonMessage: 'No valid cumulative budget ceiling configured',
      evaluatedAt: now,
    };
  }
  if (compareBaseUnits(cumulativeAfter, limits.cumulativeBudgetBaseUnits) > 0) {
    return {
      decision: 'DENY',
      reasonCode: 'CUMULATIVE_BUDGET_EXCEEDED',
      reasonMessage: `Cumulative ${cumulativeAfter} exceeds budget ${limits.cumulativeBudgetBaseUnits} base units`,
      evaluatedAt: now,
    };
  }

  return {
    decision: 'ALLOW_USER_APPROVAL',
    reasonCode: 'OK',
    reasonMessage: 'Payment request passes all deterministic policy checks',
    evaluatedAt: now,
  };
}
