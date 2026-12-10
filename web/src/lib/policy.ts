/**
 * Spending policy evaluation for LensPay.
 *
 * Pure client-side policy checks that mirror the on-chain contract rules.
 * The on-chain contract is the authoritative enforcement; client-side
 * checks provide immediate feedback before the user submits a transaction.
 */

export interface SpendingPolicy {
  maxPaymentBaseUnits: string;
  allowedMerchants: `0x${string}`[];
  allowedTokens: `0x${string}`[];
  allowedNetworks: number[];
  remainingBudgetBaseUnits: string;
}

export interface PolicyEvaluation {
  decision: "ALLOW" | "DENY";
  reasonCode: string;
  reasonMessage: string;
}

export function evaluatePaymentPolicy(
  quote: { amount: string; token: `0x${string}`; merchant: `0x${string}` },
  policy: SpendingPolicy,
  networkId: number,
  now: number
): PolicyEvaluation {
  // Amount must be positive
  if (!/^\d+$/.test(quote.amount) || BigInt(quote.amount) <= BigInt(0)) {
    return {
      decision: "DENY",
      reasonCode: "INVALID_AMOUNT",
      reasonMessage: "Amount must be greater than zero",
    };
  }

  // Network must be supported
  if (!policy.allowedNetworks.includes(networkId)) {
    return {
      decision: "DENY",
      reasonCode: "NETWORK_UNSUPPORTED",
      reasonMessage: `Network ${networkId} is not supported`,
    };
  }

  // Token must be supported
  if (!policy.allowedTokens.includes(quote.token)) {
    return {
      decision: "DENY",
      reasonCode: "ASSET_UNSUPPORTED",
      reasonMessage: "Token is not supported",
    };
  }

  // Merchant must be allowed
  if (!policy.allowedMerchants.includes(quote.merchant)) {
    return {
      decision: "DENY",
      reasonCode: "MERCHANT_NOT_ALLOWED",
      reasonMessage: "Merchant is not authorized",
    };
  }

  // Per-payment limit
  if (BigInt(quote.amount) > BigInt(policy.maxPaymentBaseUnits)) {
    return {
      decision: "DENY",
      reasonCode: "AMOUNT_OVER_LIMIT",
      reasonMessage: "Amount exceeds per-payment limit",
    };
  }

  // Cumulative budget
  if (BigInt(quote.amount) > BigInt(policy.remainingBudgetBaseUnits)) {
    return {
      decision: "DENY",
      reasonCode: "CUMULATIVE_BUDGET_EXCEEDED",
      reasonMessage: "Amount exceeds remaining budget",
    };
  }

  return {
    decision: "ALLOW",
    reasonCode: "OK",
    reasonMessage: "Payment passes all policy checks",
  };
}

export function defaultPolicy(): SpendingPolicy {
  return {
    maxPaymentBaseUnits: "10000000", // 10 tUSD8
    allowedMerchants: [] as `0x${string}`[],
    allowedTokens: [
      "0x456569838f1d43009A91ebA4263147Afd7233483" as `0x${string}`,
    ],
    allowedNetworks: [44005],
    remainingBudgetBaseUnits: "50000000", // 50 tUSD8
  };
}
