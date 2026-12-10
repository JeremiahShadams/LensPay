# LensPay — Payment Flow

## End-to-End Experience

1. **Merchant creates invoice** — Enters reference, amount, expiry, selects tUSD8
2. **Merchant signs** — Wallet signs EIP-712 typed invoice quote
3. **QR generated** — App encodes signed quote into QR code
4. **Customer scans** — LensPay camera decodes QR into invoice quote + signature
5. **Quote verified** — App validates schema; contract verifies EIP-712 signature on-chain
6. **Policy evaluated** — Amount, merchant, token, network, expiry, budget checked
7. **Proposal presented** — User sees amount, recipient, token, network, policy result
8. **Wallet approval** — Customer authorizes the on-chain transaction
9. **tUSD8 transfers** — Payer → merchant on Aevum Testnet
10. **Settlement verified** — Transaction receipt read from chain; payment state updated
11. **Receipt produced** — Invoice ID, merchant, amount, token, network, tx hash, timestamp, explorer link

## States

| State | Meaning |
|-------|---------|
| `INVOICE_SCANNED` | QR decoded into invoice quote |
| `INVOICE_VERIFIED` | Merchant signature verified on-chain |
| `PAYMENT_PROPOSED` | Agent prepared payment proposal |
| `AWAITING_APPROVAL` | Waiting for customer wallet approval |
| `APPROVAL_SUBMITTED` | Customer signed the transaction |
| `PAYMENT_SUBMITTED` | Transaction submitted to network |
| `PAYMENT_CONFIRMING` | Waiting for on-chain confirmation |
| `SETTLED` | Payment verified on-chain |
| `REJECTED` | Payment rejected (policy, signature, expiry) |
| `EXPIRED` | Invoice expired before payment |
| `FAILED` | Transaction failed on-chain |

## Replay Protection

- Each invoice ID can be registered once
- Each invoice ID can be paid once
- A modified amount invalidates the merchant signature
- A quote from a different chain or contract is invalid

## Token Flow

```
Customer wallet (tUSD8) → LensPayInvoiceCheckout.safeTransferFrom → Merchant wallet (tUSD8)
```

The contract never holds customer funds. Payment flows directly from payer to merchant.
