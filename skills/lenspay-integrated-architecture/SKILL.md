---
name: lenspay-integrated-architecture
description: Design and evolve LensPay domain boundaries, APIs, database ownership, worker/event flow and integration contracts. Use for architecture, persistence, cross-module changes and implementation planning.
---

# LensPay Integrated Architecture Skill

## Mission

Keep LensPay one coherent product. Computer vision, merchant verification, agent orchestration, policy, wallet signing, Cardano settlement and the user interface must share explicit contracts and consistent workflow state.

## Activate when

- Creating the repository structure or technical architecture.
- Adding/changing a domain module, API, database entity or event.
- Connecting the agent, CV, merchant or payment modules.
- Changing queue, worker, persistence, chain adapter or deployment topology.

## Architecture baseline

Start with a modular monolith and a separate durable worker. Do not create a microservice fleet without measured or security-driven justification.

Suggested module ownership:

- Identity: wallet ownership challenge, session and user identity.
- Merchant: merchant profile and signing-key registry.
- Capture: upload, image metadata and private storage reference.
- Vision: extracted observations and confidence.
- Payment request: signed instruction verification, expiry and replay protection.
- Agent: context and typed tool orchestration.
- Policy: deterministic eligibility and approval rules.
- Wallet: wallet interaction and signing boundary.
- Payments: payment intent and internal financial workflow.
- Cardano adapter: network-specific transaction/query logic.
- Settlement: chain observations and reconciliation.
- Notifications: receipt delivery and merchant callbacks.
- Audit: immutable-style append-only evidence records.

## Workflow

1. Inspect existing architecture and data ownership.
2. Identify domain entities, invariants and state transitions.
3. Define one source of truth per fact.
4. Specify request/response/event contracts before connecting modules.
5. Decide which work is synchronous and which needs a durable job.
6. Define retry, idempotency, timeout and recovery behaviour.
7. Record major decisions in ADRs.
8. Implement the smallest vertical slice.
9. Test both success and partial-failure cases.
10. Update architecture and API docs.

## Mandatory design principles

- Keep business rules out of transport-specific handlers and UI components.
- Use typed, runtime-validated schemas at trust boundaries.
- Persist workflow transitions; do not rely on process memory.
- Treat queue delivery as at-least-once; consumers must be idempotent.
- Use correlation IDs across capture, agent workflow, payment and chain transaction.
- Do not assume database + blockchain + external API operations are atomic.
- Use an outbox or equivalent durable publication pattern where an event must follow a committed database change.
- Do not let chain SDK types leak throughout the domain layer.
- Do not flatten eUTxO behaviour into a misleading universal blockchain interface.

## Source-of-truth map

- Vision: observation only.
- Merchant key registry: trusted merchant keys and their status.
- Signed payment request: authenticated merchant instructions after verification.
- Policy service: deterministic application authorization decision.
- User wallet: signing authority in MVP.
- Blockchain: on-chain inclusion and confirmation evidence.
- Database: application workflow, idempotency, audit and merchant records.
- Reconciliation: detects and resolves divergence without silently erasing evidence.

## Required deliverables

For significant architecture changes update:

- `docs/ARCHITECTURE.md`.
- `docs/SYSTEM_DESIGN.md`.
- `docs/API.md` or contract schemas.
- `docs/DATABASE.md`.
- An ADR describing context, options, decision, trade-offs and consequences.

## Quality gate

Before merging, a developer can answer: who owns this data, what contract crosses the boundary, what happens on timeout/retry/duplicate delivery, and how the system recovers after a partial failure.

## Common mistakes

- Starting with microservices without an operational need.
- Duplicating business rules in API, agent and frontend.
- Letting model output directly update payment state.
- Assuming exactly-once message delivery.
- Treating an RPC response as a complete reconciliation system.
- Creating generic interfaces that erase chain-specific security and transaction semantics.
