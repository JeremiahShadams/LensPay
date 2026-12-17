# LensPay Architecture

## 1. Recommended starting topology

Use a **modular monolith with one separate worker process**. This keeps development and deployment understandable while allowing long-running OCR, event polling and webhook tasks to run outside web requests.

```text
Mobile / Desktop Browser
  ├── Camera + QR capture
  ├── Invoice review + user approval
  └── CIP-30 wallet interface
             │ HTTPS / typed API
             ▼
       LensPay Web/API
  ├── Identity & sessions
  ├── Merchant registry
  ├── Capture & document records
  ├── Signed request verification
  ├── Agent orchestration
  ├── Deterministic policy engine
  ├── Payment intents & ledger
  ├── Wallet transaction coordination
  └── Receipt & activity API
       │           │
       │           ├──────── PostgreSQL
       │           └──────── Private object storage
       ▼
  Durable job/event queue
       │
       ▼
     Worker
  ├── OCR / document processing
  ├── Chain event/transaction monitoring
  ├── Confirmation tracking
  ├── Reconciliation
  └── Webhook/notification delivery
       │
       ▼
  Cardano Adapter
  ├── Provider/indexer access
  ├── MeshJS transaction construction
  ├── Wallet/CIP-30 integration contract
  └── Cardano protocol/validator interface
       │
       ▼
  Cardano local devnet / Preprod
```

## 2. Ownership boundaries

| Module | Owns | Must not own |
|---|---|---|
| Capture | image metadata, upload lifecycle | truth of invoice instructions |
| Vision | extracted observations and confidence | merchant authenticity, payment authority |
| Merchant | merchant identity, signing-key registry | chain settlement |
| Payment request | signed instruction verification, expiry, replay | user's spending mandate |
| Agent | interpretation and proposals | private keys, policy override, self-approval |
| Policy | deterministic eligibility decisions | OCR or model interpretation |
| Wallet | approval and signing boundary | application ledger truth |
| Cardano adapter | network-specific build/query/submit operations | business policy and user profile |
| Payments | internal payment lifecycle and idempotency | independent chain confirmation |
| Settlement | chain monitoring and reconciliation | merchant identity policy |
| Audit | sensitive-action evidence | mutable business state |

## 3. Persistence and asynchronous work

PostgreSQL is the source of truth for application entities and workflow state. Store image binaries in private object storage (local private volume for development; compatible private object storage for deployment). Use a durable queue for expensive or retryable work. Queue messages are at-least-once: consumers must be idempotent.

## 4. Chain abstraction

Define a narrow `ChainAdapter` interface for operations the application actually needs, such as network metadata, payment transaction construction, transaction submission, transaction lookup and payment event discovery. Keep the first implementation Cardano-specific. Do not conceal eUTxO, asset-ID, wallet-signing or confirmation semantics. Add a second chain only after Cardano works end to end and only by implementing contract-tested adapter behaviour.

### Dual-chain architectural preparation (future EVM, not MVP)

The long-term product vision includes EVM-compatible networks, with QDay Aevum as the initial planned EVM integration. To prepare for this without violating MVP scope:

- **Shared domain concepts** (users, merchants, invoice documents, private drafts, payment requests, payment intents, transactions, settlement evidence, audit records) are designed to be chain-agnostic where possible.
- **Chain-specific concepts and operations must remain separate.** The Cardano implementation retains its own CIP-30 wallet integration, eUTxO transaction construction, native asset identity (network + policy ID + asset name hex), fee/collateral handling, transaction submission, and settlement evidence.
- A future EVM adapter must independently own EIP-1193 wallet integration, viem clients, EVM network identity, ERC-20 token identity (network + contract address), approval/payment operations, EVM transaction receipts, event decoding, and contract-state verification.
- No lowest-common-denominator transaction interface hides meaningful differences between chains.
- The `ChainAdapter` interface is Cardano-specific for MVP. A second chain adapter is added only after Cardano works end to end and only by implementing contract-tested adapter behaviour.

**MVP restriction:** Do not introduce viem, `window.ethereum`, EVM contract addresses, ERC-20 approval/payment, or EVM settlement verification into the Cardano MVP. Do not claim dual-chain support exists.

## 5. Payment state and consistency

The backend manages payment workflow state; the blockchain provides external transaction evidence. Do not assume distributed atomicity. Use a durable payment record, idempotency keys, event records, transactional outbox where appropriate and reconciliation jobs. On a crash after submission, look up the transaction/payment by persisted reference before creating or submitting another transaction.

## 6. Security boundaries

- Browser camera uploads are untrusted.
- QR payloads and OCR text are untrusted.
- Merchant instructions must be cryptographically authenticated against a server-managed merchant key registry.
- Agent output is untrusted until schema-validated and policy-checked.
- Wallet signing must be performed by the user's wallet for MVP.
- Backend secrets are never exposed to the browser or LLM.
- Chain explorer links are for user visibility; the backend verifies transactions through configured providers.

## 7. Critical ADRs to create before implementation

1. `ADR-001` Modular monolith plus worker.
2. `ADR-002` Payment request format and merchant signature.
3. `ADR-003` Cardano test environment and asset strategy.
4. `ADR-004` OCR/provider strategy and image retention.
5. `ADR-005` Wallet identity and CIP-30 signing boundary.
6. `ADR-006` Payment correlation and replay prevention.
7. `ADR-007` On-chain mandate design and ContractsLibrary composition, only after source review.
