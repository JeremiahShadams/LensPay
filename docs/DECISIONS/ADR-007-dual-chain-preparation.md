# ADR-007: Dual-chain architectural preparation (future EVM, not MVP)

## Context

The long-term LensPay product vision includes multi-chain support, with Cardano as the current MVP target and EVM-compatible networks (initially QDay Aevum) as a planned future expansion. The architecture must be designed so that a future EVM implementation can be added without rewriting the shared product, while the MVP remains strictly Cardano-only.

## Options

1. **Cardano-only MVP with chain-agnostic domain boundaries** — shared concepts (users, merchants, invoices, payment requests, intents, transactions, settlement evidence, audit) are chain-agnostic where possible; chain-specific operations (wallet integration, transaction construction, asset identity, settlement evidence) are confined to chain-specific adapters. No EVM code in MVP.
2. **Dual-chain MVP** — implement both Cardano and EVM adapters concurrently. Rejected: violates AGENTS.md MVP scope ("A second chain is not part of MVP"), doubles implementation and test surface, and risks a misleading lowest-common-denominator API.
3. **Lowest-common-denominator transaction interface** — a single generic interface hiding eUTxO vs account-model differences. Rejected: explicitly discouraged by AGENTS.md and docs/ARCHITECTURE.md; erases meaningful chain-specific security and transaction semantics.

## Decision

Adopt option 1:

- **MVP (Cardano-only):** CIP-30 wallet integration, eUTxO transaction construction, native asset identity (network + policy ID + asset name hex), fee/collateral handling, transaction submission, Cardano settlement evidence.
- **Future EVM adapter (not MVP):** EIP-1193 wallet integration, viem clients, EVM network identity, ERC-20 token identity (network + contract address), ERC-20 approval/payment operations, EVM transaction receipts, event decoding, contract-state verification.
- **Shared domain:** users, merchants, invoice documents, private drafts, payment requests, payment intents, transactions, settlement evidence, audit records.
- No viem, `window.ethereum`, EVM contract addresses, ERC-20 approval/payment, or EVM settlement verification in the Cardano MVP.
- No claim of dual-chain support in MVP.

## Trade-offs

- (+) Shared domain model reduces future integration cost; no duplication of user/merchant/payment concepts.
- (+) Chain-specific adapters preserve eUTxO and EVM semantic differences.
- (+) MVP scope remains Cardano-only per AGENTS.md.
- (-) Future EVM work requires adding a second adapter and re-examining the ChainAdapter boundary.
- (-) No EVM functionality can be demonstrated or tested in MVP.

## Consequences

- `packages/cardano` owns all Cardano-specific logic behind a narrow `ChainAdapter` interface.
- `packages/domain` and `packages/contracts` remain chain-agnostic where possible (payment state, policy, extraction, monetary rules).
- A future `packages/evm` (or equivalent) would own EVM-specific logic independently.
- The `NetworkIdSchema` in `packages/contracts/src/network.ts` currently allows only `cardano:*` values; it would be extended only when EVM is added to MVP.
- AGENTS.md, PRODUCT_SPEC.md, ARCHITECTURE.md, RISK_REGISTER.md, and ACCEPTANCE_CRITERIA.md all reflect this decision.
