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
