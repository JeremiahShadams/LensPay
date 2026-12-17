# LensPay Product Specification

## 1. Product statement

LensPay is a visual, agentic stablecoin payment platform. A user scans a merchant QR code or photographs a supported invoice; LensPay extracts the payment context, authenticates the merchant's instructions, prepares a policy-checked payment, obtains the required authorization, executes through the supported blockchain, verifies settlement and produces a receipt.

**Tagline:** See it. Understand it. Pay it.

## 1.1 Long-term product vision (not MVP)

The long-term LensPay product vision is a multi-chain payment platform supporting:

1. **Cardano** — the current MVP target.
2. **EVM-compatible networks**, with QDay Aevum as the initial planned EVM integration.

This is an explicit product direction. The current MVP remains Cardano-only. Shared domain concepts (users, merchants, invoice documents, private drafts, payment requests, payment intents, transactions, settlement evidence, audit records) are designed to be chain-agnostic where possible, but chain-specific concepts and operations remain separate. The Cardano implementation retains its own CIP-30 wallet integration, eUTxO transaction construction, native asset identity, fee/collateral handling, transaction submission, and settlement evidence. A future EVM adapter must independently own EIP-1193 wallet integration, viem clients, EVM network identity, ERC-20 token identity, approval/payment operations, transaction receipts, event decoding, and contract-state verification. No lowest-common-denominator transaction interface is used to hide meaningful differences between chains.

Do not interpret the long-term multi-chain vision as permission to introduce EVM implementation into the current MVP. Any future decision to bring EVM into the MVP requires a separate explicit scope-change approval and updated acceptance criteria.

## 2. Users

- **Payer:** scans payment requests, reviews proposals, approves payments and sees receipts.
- **Merchant operator:** creates signed payment requests and monitors payment status.
- **Platform operator:** manages supported assets/networks, merchant verification, operational alerts and policy controls.

## 3. MVP use case

A registered demo merchant creates an invoice payment request for one supported Cardano test environment and asset. LensPay presents it as a QR/deep link. The payer scans the code or photographs the invoice. LensPay extracts visible invoice fields, fetches and verifies the signed request, displays mismatches and confidence, checks spending policy, obtains explicit wallet approval, submits the transaction, independently verifies on-chain inclusion/confirmation and issues a receipt.

## 4. MVP included

- Wallet-based identity/connection appropriate to the demo.
- Demo merchant registration and signing-key lifecycle.
- Signed payment request schema.
- QR/deep-link generation and scanning.
- Camera and image upload.
- OCR/document extraction with confidence and human correction.
- Payment request verification, expiry and replay protection.
- Agent proposal using typed tools.
- Deterministic policy checks.
- User-approved transaction signing.
- One Cardano environment and one explicitly verified test asset.
- Transaction monitoring, confirmation, reconciliation and receipt.
- Security, unit, integration and end-to-end tests.

## 5. MVP excluded

- Production custody or hosted signing of customer funds.
- Unrestricted autonomous spending.
- General shopping/purchasing from product photos.
- Multiple blockchains.
- Bridges and cross-chain settlement.
- Fiat conversion/off-ramp.
- Recurring unattended payment.
- Production merchant onboarding/KYC unless competition/product requirements explicitly require it.
- Production funds, production stablecoin treasury or claims of audit.

## 6. Functional requirements

### FR-01 Capture

The payer can scan a QR or take/upload an image. The system validates file type and size, strips unnecessary metadata where feasible, stores the image privately and issues a capture ID.

### FR-02 Extraction

The vision pipeline returns typed fields, confidence, provenance and unresolved fields. It never invents a recipient address or marks an invoice authentic.

### FR-03 Verify payment request

The server fetches or decodes the canonical signed payment request and verifies merchant registration, signature, key status, expiry, nonce/replay status, supported network, supported asset and amount constraints.

### FR-04 Review

The payer sees the verified payment request separately from OCR observations. Any material mismatch triggers review and prevents automatic payment.

### FR-05 Agent proposal

The agent creates a structured proposal using typed tools. It cannot sign, bypass policy, alter the verified request or self-approve.

### FR-06 Policy

A deterministic service evaluates transaction eligibility. The MVP defaults to user approval for every payment.

### FR-07 Payment execution

The wallet signs the exact transaction the user reviewed. Server-side checks and chain validation ensure the submitted transaction matches the approved request as closely as the network's transaction model permits.

### FR-08 Settlement

A chain adapter and provider independently inspect the transaction and update status according to documented confirmation rules.

### FR-09 Receipt

A receipt links the internal payment ID to the network, transaction ID, asset, amount, merchant request and settlement evidence.

## 7. Non-functional requirements

- Financial precision: no binary floating-point arithmetic for token units.
- Security: least privilege, signed merchant instructions, explicit wallet authorization, no key exposure to model.
- Reliability: idempotent processing, durable job/event records, retries only where safe, recovery after worker restart.
- Privacy: private image storage, purpose limitation, retention/deletion policy, no raw personal documents on-chain.
- Maintainability: modular monolith, typed contracts, migrations, ADRs and tests.
- Usability: mobile-first capture, clear extraction confidence and unmistakable transaction status.
- Observability: structured logs and correlation IDs across capture, agent, payment and transaction.

## 8. Success criteria

The MVP is successful when a user can complete the full invoice/QR-to-settlement path on a supported test environment, a tampered/expired/duplicate/unauthorized request is blocked, a transaction outside policy is rejected before signing or by the enforceable on-chain rule where applicable, and the receipt can be independently verified.

## 9. Acceptance criteria

### AC-01 Identity and sessions
- A user can register with email and password.
- A registered user can sign in and receive a secure session.
- Sessions expire and require re-authentication after the configured TTL.
- Protected API routes reject unauthenticated requests with 401.

### AC-02 Private invoice drafts
- An authenticated user can create, read, update, and delete private invoice drafts.
- Drafts are owned by the creating user and are not visible to other users.
- Drafts are marked as "Draft — not signed or issued" and are never treated as payment requests.

### AC-03 Merchant-signed payment requests
- A registered demo merchant can create a signed payment request (requestId, merchantId, networkId, asset, amountBaseUnits, recipient, createdAt, expiresAt, nonce, merchantKeyId, signature).
- The signature is verified server-side against the registered merchant signing key.
- Expired requests, revoked keys, replayed nonces, unsupported networks/assets, and invalid signatures are rejected.

### AC-04 QR/deep-link
- A signed payment request can be exposed as a QR/deep link containing an opaque request ID.
- Scanning the QR retrieves the request from the API and verifies it before display.

### AC-05 Cardano payment
- Server-side deterministic policy evaluation runs before any proposal (ALLOW_USER_APPROVAL / DENY / REQUIRES_REVIEW).
- CIP-30 wallet connection works in a supported browser wallet.
- The wallet signs the exact Cardano transaction the user reviewed.
- The signed transaction is submitted through the wallet provider.

### AC-06 Settlement and receipt
- Chain monitoring independently verifies transaction inclusion and confirmation.
- A receipt is issued only after settlement evidence is verified (transaction hash, block, confirmations, asset, amount, recipient match).
- Payment history is available to the authenticated user.

### AC-07 Security boundaries
- No JavaScript floating-point is used for token amounts; base-unit integer strings are used.
- Asset identity is network + policy ID + asset name hex, never ticker alone.
- OCR/QR output is untrusted; never authoritative for recipient or amount.
- The agent has no private keys and no unrestricted submit tool.
- A submitted transaction is not labelled "paid" before independent settlement verification.

## 10. Assumptions requiring confirmation

- The hackathon requires Cardano, cardano-init and ContractsLibrary; verify the latest official rules.
- A suitable testnet token may need to be created/used; do not assume a mainnet stablecoin has a corresponding testnet asset.
- Merchant signature and QR formats are project-defined; document versioning and key management.
- OCR accuracy varies with invoice quality and language; user correction is part of MVP.
- The precise on-chain mandate design depends on current ContractsLibrary source, module status and transaction composition constraints.
