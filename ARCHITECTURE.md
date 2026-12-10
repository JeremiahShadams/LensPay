# LensPay — Architecture

## Overview

LensPay is a modular monolith with three deployment units:

```
contracts/   Foundry Solidity project (LensPayInvoiceCheckout)
packages/    Shared TypeScript (chain config, ABIs, EIP-712 helpers)
web/         Next.js frontend (merchant creation, QR scan, payment, receipt)
```

## Domain Boundaries

| Module | Responsibility |
|--------|----------------|
| `contracts/src/LensPayInvoiceCheckout.sol` | On-chain invoice validation, merchant signature verification, tUSD8 settlement, replay protection |
| `packages/aevum/` | Chain config (Aevum 44005), tUSD8 ABI, EIP-712 domain, getLogsChunked |
| `web/src/app/` | UI screens: landing, merchant creation, scan, verified, proposal, receipt |
| `web/src/lib/` | EIP-712 signing, QR decoding, policy evaluation, transaction submission |

## Trust Boundaries

1. **Computer vision extracts; it does not authenticate.** QR content is untrusted input.
2. **Merchant signature authenticates.** Every payment requires a valid EIP-712 merchant signature verified on-chain.
3. **The agent proposes; the user authorizes.** The agent prepares a payment proposal but cannot sign or execute transactions.
4. **Policy engine decides deterministically.** Amount, merchant, token, network, expiry, budget checks are enforced on-chain.
5. **The wallet authorizes.** The customer's wallet signs and submits the on-chain transaction.
6. **The chain provides settlement evidence.** Payment is verified by reading the transaction receipt on-chain.
7. **The backend coordinates.** The frontend is the coordination layer; no separate backend is required for the MVP.

## Payment State Machine

```
INVOICE_SCANNED → INVOICE_VERIFIED → PAYMENT_PROPOSED → AWAITING_APPROVAL
    ↓                                              ↓
 REJECTED                                  APPROVAL_SUBMITTED → PAYMENT_SUBMITTED
                                                                ↓
                                                          PAYMENT_CONFIRMING → SETTLED
                                                                ↓
                                                           FAILED / REJECTED
```

## Security Properties

- Replay protection: each invoice ID pays at most once
- Modified amounts rejected: signature covers exact amount
- Cross-chain replay prevented: EIP-712 domain includes chain ID
- Unauthorized merchants rejected: only authorized signers can create quotes
- No floating-point arithmetic: all amounts in integer base units
- Reentrancy protection: invoice marked paid before token transfer
- CEI pattern: Checks-Effects-Interactions throughout

## Data Flow

```
Merchant Wallet → EIP-712 Signature → QR Code → Camera Scan
                                              ↓
                                    Frontend decodes + verifies schema
                                              ↓
                                    On-chain signature verification
                                              ↓
                                    Policy evaluation (amount, merchant, token, network, expiry)
                                              ↓
                                    Payment proposal presented to user
                                              ↓
                                    Customer wallet approves + signs transaction
                                              ↓
                                    tUSD8 transfer: payer → merchant
                                              ↓
                                    Transaction receipt verified on-chain
                                              ↓
                                    Receipt generated
```
