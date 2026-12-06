# ADR-006: Payment idempotency and recovery

## Context

Payments involve multiple non-atomic systems: application database, Cardano blockchain, RPC/indexer provider, wallet, and queue. A submission can succeed on-chain while the API response is lost, or a worker can restart mid-flow. Duplicate submissions must be prevented, and partial failures must be recoverable without double-charging.

## Options

1. **Database uniqueness + idempotency keys** — unique constraints on merchant+request/nonce and idempotency keys for payment creation and submission attempts; retries inspect persisted status before resubmitting.
2. **Distributed transaction / two-phase commit** — not feasible across database + blockchain + wallet.
3. **Blind retry on timeout** — unsafe; risks duplicate payments.

## Decision

Adopt option 1: idempotency keys and database uniqueness constraints. Every payment intent and transaction submission attempt is recorded with an idempotency key before external submission. On uncertain submit results, the system queries persisted identifiers and chain/provider evidence and reconciles before resubmitting. A refund is a new transaction, never a reversal.

The worker uses bounded polling/subscription with a persistent cursor/checkpoint, idempotent event ingestion, duplicate detection, backfill/recovery after downtime, and provider timeout/retry behaviour.

## Trade-offs

- (+) No duplicate payment records or repeated submissions after worker restart, provider outage, or duplicate observation.
- (+) Submission timeout is handled by querying chain evidence, not blind resubmission.
- (-) Requires careful transactional ordering: persist intent before submission, record outcome after.
- (-) Reconciliation is eventually consistent; a `RECONCILIATION_REQUIRED` state handles divergence.

## Consequences

- Payment state transitions are explicit and server-side validated (CREATED → … → SETTLED, plus terminal/exception states).
- A submitted transaction is not treated as settled until independent chain confirmation satisfies the documented policy.
- Webhook consumers tolerate duplicate delivery.
- All sensitive authorization and payment events are recorded in the audit log.
