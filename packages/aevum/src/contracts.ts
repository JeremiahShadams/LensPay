import { parseAbi } from "viem";

export type Address = `0x${string}`;

/** tUSD8 on Aevum testnet: a USDC-style token (FiatTokenV2) with 6 decimals, EIP-2612 and EIP-3009. */
export const TUSD8_ADDRESS: Address = "0x456569838f1d43009A91ebA4263147Afd7233483";
export const TUSD8_DECIMALS = 6;

/** EIP-712 domain of tUSD8. */
export function tusd8Domain(chainId: number, verifyingContract: Address) {
  return { name: "tUSD8", version: "2", chainId, verifyingContract } as const;
}

export const erc20Abi = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
]);

export const eip3009Abi = parseAbi([
  "function authorizationState(address authorizer, bytes32 nonce) view returns (bool)",
  "function transferWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)",
  "function receiveWithAuthorization(address from, address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, uint8 v, bytes32 r, bytes32 s)",
]);

/** ABI of contracts/src/LensPayInvoiceCheckout.sol. */
export const lensPayInvoiceCheckoutAbi = parseAbi([
  "function token() view returns (address)",
  "function owner() view returns (address)",
  "function authorizeSigner(address merchant, address signer)",
  "function revokeSigner(address merchant, address signer)",
  "function isAuthorizedSigner(address merchant, address signer) view returns (bool)",
  "function domainSeparator() view returns (bytes32)",
  "function invoiceQuoteTypeHash() view returns (bytes32)",
  "function hashInvoiceQuote(tuple bytes32 invoiceId,address merchant,address signer,address token,uint256 amount,uint64 expiration,address payer,bytes32 nonce) view returns (bytes32)",
  "function registerQuote(tuple bytes32 invoiceId,address merchant,address signer,address token,uint256 amount,uint64 expiration,address payer,bytes32 nonce,uint8 v,bytes32 r,bytes32 s)",
  "function pay(bytes32 invoiceId,address payer,uint256 amount,uint8 v,bytes32 r,bytes32 s)",
  "function quoteOf(bytes32 invoiceId) view returns ((bytes32 invoiceId,address merchant,address signer,address token,uint256 amount,uint64 expiration,address payer,bytes32 nonce))",
  "function paymentOf(bytes32 invoiceId) view returns ((address payer,uint256 amount,uint64 settledAt))",
  "function isPaid(bytes32 invoiceId) view returns (bool)",
  "function isRegistered(bytes32 invoiceId) view returns (bool)",
  "event SignerAuthorized(address indexed merchant, address indexed signer)",
  "event SignerRevoked(address indexed merchant, address indexed signer)",
  "event QuoteRegistered(bytes32 indexed invoiceId,address indexed merchant,address signer,address token,uint256 amount,uint64 expiration)",
  "event InvoicePaid(bytes32 indexed invoiceId,address indexed payer,address indexed merchant,address token,uint256 amount,uint64 settledAt)",
  "error ZeroAddress()",
  "error ZeroAmount()",
  "error AlreadyPaid(bytes32 invoiceId)",
  "error ExpiredInvoice(bytes32 invoiceId)",
  "error NotYetValid(bytes32 invoiceId)",
  "error UnauthorizedSigner(address signer, address merchant)",
  "error InvalidQuote(bytes32 invoiceId)",
  "error MismatchedToken(address expected, address actual)",
  "error MismatchedAmount(uint256 expected, uint256 actual)",
  "error MismatchedPayer(address expected, address actual)",
  "error InvalidSignature(bytes32 invoiceId)",
]);
