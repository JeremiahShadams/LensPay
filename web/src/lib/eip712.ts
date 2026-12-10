/**
 * EIP-712 typed data for LensPay invoice quotes.
 *
 * The merchant signs this structure; the customer's app verifies it
 * before presenting a payment proposal.
 */

export interface InvoiceQuote {
  invoiceId: `0x${string}`;
  merchant: `0x${string}`;
  signer: `0x${string}`;
  token: `0x${string}`;
  amount: string; // decimal string of base units
  expiration: number; // Unix timestamp seconds
  payer: `0x${string}`;
  nonce: `0x${string}`;
}

export interface InvoiceQuoteSignature {
  v: number;
  r: `0x${string}`;
  s: `0x${string}`;
}

export const INVOICE_QUOTE_TYPES = {
  InvoiceQuote: [
    { name: "invoiceId", type: "bytes32" },
    { name: "merchant", type: "address" },
    { name: "signer", type: "address" },
    { name: "token", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "expiration", type: "uint64" },
    { name: "payer", type: "address" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

export const INVOICE_QUOTE_PRIMARY_TYPE = "InvoiceQuote";

export function invoiceQuoteDomain(chainId: number, verifyingContract: `0x${string}`) {
  return {
    name: "LensPayInvoice",
    version: "1",
    chainId,
    verifyingContract,
  } as const;
}

export function generateInvoiceId(): `0x${string}` {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 32; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}` as `0x${string}`;
}

export function generateNonce(): `0x${string}` {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 32; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}` as `0x${string}`;
}

export function amountToBaseUnits(amount: string, decimals: number): string {
  const [intPart, fracPart = ""] = amount.split(".");
  const padded = (fracPart + "0".repeat(decimals)).slice(0, decimals);
  const magnitude = intPart + padded;
  return BigInt(magnitude).toString();
}

export function baseUnitsToDisplay(baseUnits: string, decimals: number): string {
  const magnitude = baseUnits.padStart(decimals + 1, "0");
  const split = magnitude.length - decimals;
  const intPart = magnitude.slice(0, split) || "0";
  let fracPart = magnitude.slice(split);
  fracPart = fracPart.replace(/0+$/, "") || "0";
  return `${intPart}.${fracPart}`;
}
