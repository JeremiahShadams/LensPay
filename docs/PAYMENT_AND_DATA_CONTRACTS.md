# LensPay Payment and Data Contracts

These are domain-level contracts. Implement them as shared runtime-validated schemas and TypeScript types. Do not treat this document's JSON as a substitute for validation.

## 1. Canonical payment request (conceptual)

```json
{
  "schemaVersion": 1,
  "requestId": "prq_opaque_random_id",
  "merchantId": "mer_demo_001",
  "invoiceRef": "INV-2026-1042",
  "networkId": "cardano:preprod",
  "asset": {
    "policyId": "verified_policy_id",
    "assetNameHex": "verified_asset_name_hex",
    "decimals": 6
  },
  "amountBaseUnits": "12500000",
  "recipient": "addr_test1...",
  "createdAt": "2026-12-06T10:00:00Z",
  "expiresAt": "2026-12-06T11:00:00Z",
  "nonce": "unique_random_nonce",
  "merchantKeyId": "mk_2026_01",
  "signature": "base64_signature"
}
```

This is a project-defined example, not a Cardano standard. Define canonical serialization (e.g. JSON Canonicalization Scheme, RFC 8785) and a standard signature scheme. Sign every field that affects payment. Include a key ID and merchant registry lifecycle. Keep `amountBaseUnits` as a decimal string to avoid JSON number precision loss. In the first version, QR should preferably contain an opaque request URL/ID; the application fetches and verifies the signed canonical request from the LensPay API.

## 2. Extraction result

```json
{
  "captureId": "cap_opaque_id",
  "documentType": "invoice",
  "fields": {
    "merchantName": {"value": "Demo Merchant", "confidence": 0.97, "source": "ocr"},
    "invoiceRef": {"value": "INV-2026-1042", "confidence": 0.99, "source": "ocr"},
    "total": {"value": "12.50", "currency": "USD", "confidence": 0.95, "source": "ocr"}
  },
  "qrRequestId": "prq_opaque_random_id",
  "unresolvedFields": [],
  "requiresHumanReview": false
}
```

The numeric values are illustrative. Extraction confidence is a model/processor estimate, not a calibrated probability unless validated. The extracted `total` is an observation; the signed request's `amountBaseUnits` is the merchant-authenticated amount after successful verification. Surface discrepancies.

## 3. Payment proposal

A proposal references a verified request and contains an intended operation, explanation, policy evaluation reference, fees/estimates and expiry. It is not an authorization or a transaction.

## 4. Authorization record

Persist the payer, wallet address, exact transaction/body hash or equivalent transaction commitment, payment request ID, policy result, wallet-signing evidence/reference, timestamp and expiry. Ensure the signed transaction is the transaction the user reviewed.

## 5. Payment state values

Recommended core states:

- `CREATED`
- `CAPTURED`
- `EXTRACTED`
- `VERIFIED`
- `PROPOSED`
- `AWAITING_AUTHORIZATION`
- `AUTHORIZED`
- `SUBMITTED`
- `CONFIRMING`
- `SETTLED`

Exception states: `REJECTED`, `EXPIRED`, `CANCELLED`, `FAILED`, `REQUIRES_REVIEW`, `RECONCILIATION_REQUIRED`.

Define an explicit transition table in code. Do not permit clients or models to set arbitrary states.

## 6. Idempotency and replay

- Use unique `requestId` and merchant nonce.
- Enforce a unique constraint on merchant + request/nonce as appropriate.
- Record replay consumption transactionally.
- Use idempotency keys for payment creation and transaction submission attempts.
- A retry must first inspect persisted status and chain evidence; it must not blindly submit another transfer.
- Webhook consumers must tolerate duplicate delivery.

## 7. Monetary rules

- Store token amounts in base units (integer/bigint or string-safe equivalent).
- Store asset identity as network + policy/contract ID + asset name/standard metadata.
- Never identify an asset by ticker alone.
- Use trusted decimal metadata verified for the exact asset.
- Display amounts by converting base units using decimal-safe arithmetic.
