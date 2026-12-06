# ADR-001: Modular monolith plus separate durable worker

## Context

LensPay needs a cohesive application that combines camera capture, computer vision, merchant verification, deterministic policy, agent orchestration, wallet signing, Cardano transaction handling, settlement monitoring, and receipts. A microservice fleet would add operational complexity (service discovery, inter-service auth, distributed tracing, deployment orchestration) that is not justified at MVP scale. Conversely, a single monolithic process cannot cleanly isolate long-running work (OCR, chain polling, reconciliation) from HTTP request handling.

## Options

1. **Microservices** — separate services per domain module with HTTP/RPC between them.
2. **Single monolith** — one process handling everything, including long-running jobs in-process.
3. **Modular monolith + separate durable worker** — one web/API process plus a dedicated worker process for background jobs, sharing a database and queue.

## Decision

Adopt option 3: a modular monolith (web + API in one process; worker separate) with clearly bounded domain modules:
- identity, merchant, capture, vision, payment-requests, agent, policy, wallet, payments, cardano, settlement, notifications, audit.

The worker handles OCR/document processing, chain event/transaction monitoring, confirmation tracking, reconciliation, and webhook/notification delivery. PostgreSQL is the application source of truth; Redis + BullMQ backs the durable queue.

## Trade-offs

- (+) Simple deployment and operations compared to microservices.
- (+) Shared database avoids distributed transactions and data-consistency complexity.
- (+) Worker can be scaled independently for OCR/chain polling load.
- (-) A process crash affects both API and background work; mitigated by durable queue and idempotent consumers.
- (-) Future extraction of a module into its own service requires interface refactoring; acceptable at MVP.

## Consequences

- Domain logic is organized by module, not by technical layer.
- Queue delivery is at-least-once; all consumers must be idempotent.
- Chain SDK types are confined to `packages/cardano` behind a narrow `ChainAdapter` interface.
- A second chain is not part of MVP; the adapter is Cardano-specific.
- No service mesh, service discovery, or inter-service auth is needed at MVP.
