# ADR-005: Wallet identity and CIP-30 signing boundary

## Context

The MVP requires explicit user approval using a supported wallet interface. The LLM/agent must not access private keys or signing secrets. Wallet connection is not transaction authorization — a connected wallet does not mean the user agreed to a specific payment.

## Options

1. **CIP-30 browser wallet** — the user's wallet keeps keys on-device and prompts approval for each signature; the dApp requests access and submits through the wallet provider.
2. **Server-held user seed phrase / custodial signing** — deferred; explicitly excluded from MVP by AGENTS.md.
3. **Autonomous agent signing** — deferred; requires a separately reviewed mandate, restricted signer, and security gate.

## Decision

Adopt option 1: CIP-30 for browser wallet connection and user-approved signing. The API constructs the exact transaction intent; the user's wallet prompts them to sign the exact transaction. The app submits the signed transaction through the selected provider.

Wallet ownership is validated with a fresh, single-use challenge when creating a durable account association; a connected address supplied by the browser alone is never trusted. Wallet signing evidence (transaction/body hash, wallet address, payment request ID, policy result, timestamp) is persisted in the authorization record.

## Trade-offs

- (+) User retains full control of keys; no server-side signing material.
- (+) Explicit per-transaction approval matches the "agent proposes, user disposes" trust model.
- (-) Requires a supported browser wallet and secure context (localhost/HTTPS).
- (-) UX friction per payment; acceptable for MVP.

## Consequences

- The agent has no private signing material and no unrestricted submit tool.
- A submitted transaction is not settled; settlement is verified independently by the chain.
- Wallet address ownership is proven via challenge-response, not by trusting the connected address.
- No seed phrases, mnemonics, or private keys are stored, logged, or sent to the LLM.
