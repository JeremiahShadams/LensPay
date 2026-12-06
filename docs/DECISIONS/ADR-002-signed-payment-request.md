# ADR-002: Signed payment request format and merchant signature

## Context

Payment execution must be authenticated by a registered merchant, not by computer vision output. The system needs a canonical, tamper-evident payment instruction that can be exposed via QR/deep link, fetched by the app, verified server-side, and replay-protected.

## Options

1. **Self-contained signed QR payload** — the QR holds the full signed request (merchant ID, amount, recipient, expiry, nonce, signature).
2. **Opaque reference in QR** — the QR holds only an HTTPS/deep-link containing a payment request ID; the app fetches and verifies the signed canonical request from the LensPay API.
3. **Unsigned merchant instruction + server lookup** — the QR references a request; the server serves merchant instructions without cryptographic signature.

## Decision

Adopt option 2: QR/deep-link contains an opaque payment request URL/ID. The application retrieves the signed canonical payment request from the LensPay API and verifies merchant registration, signature, key status, expiry, nonce/replay, supported network, supported asset, and amount constraints before any proposal.

The signed payload canonical form (project-defined, RFC 8785 reference) includes: `schemaVersion`, `requestId`, `merchantId`, `invoiceRef`, `networkId`, `asset` (policyId, assetNameHex, decimals), `amountBaseUnits` (decimal string), `recipient`, `createdAt`, `expiresAt`, `nonce`, `merchantKeyId`, `signature`. Every payment-critical field is covered by the signature.

## Trade-offs

- (+) Recipient address never comes from an untrusted image; it comes from the verified signed request.
- (+) Signature, expiry, and replay are checked server-side on every fetch and before submission.
- (+) Short opaque QR is resilient to tampering and avoids embedding raw addresses.
- (-) Requires network access to fetch the request at scan time; offline self-contained QR is deferred.
- (-) Requires a merchant signing-key registry and canonical serialization implementation.

## Consequences

- Vision/OCR output is never authoritative for recipient or amount.
- A modified amount, recipient, asset, network, expired request, revoked key, or replayed nonce is rejected (Gate 4).
- QR payloads are parsed only against supported LensPay formats; unknown schemes/domains are rejected.
- `amountBaseUnits` is a decimal string to prevent JSON number precision loss.
