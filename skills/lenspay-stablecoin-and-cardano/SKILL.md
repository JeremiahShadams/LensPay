---
name: lenspay-stablecoin-and-cardano
description: Implement stablecoin domain rules, Cardano wallet connection, Aiken validators, cardano-init, ContractsLibrary composition, transaction construction and settlement verification. Use for all blockchain/payment infrastructure work.
---

# LensPay Stablecoin and Cardano Engineering Skill

## Mission

Implement a correct, testable Cardano payment path for LensPay while keeping chain-specific code behind a narrow adapter. The MVP uses explicit user-controlled wallet signing; bounded autonomous authority is a later, separately reviewed capability.

## Activate when

- Selecting assets/networks or modelling payment amounts.
- Connecting a Cardano wallet through CIP-30.
- Building or submitting Cardano transactions.
- Writing Aiken validators or composing ContractsLibrary modules.
- Monitoring UTxOs/transactions and reconciling settlement.

## Research before coding

Read the current official docs and exact checked-out source for:

- `cardano-init`: https://github.com/input-output-hk/cardano-init
- `ContractsLibrary`: https://github.com/input-output-hk/contracts-library
- CIP-30 wallet guidance: https://developers.cardano.org/docs/developers/curriculum/dapps/connect-a-wallet/
- Aiken: https://aiken-lang.org/fundamentals/getting-started
- MeshJS: https://meshjs.dev/
- Cardano contract catalogue: https://developers.cardano.org/contracts/

Check tool registry and help output. Pin toolchain versions and source commits. Do not assume README marketing status means an artifact is audited or production-ready. ContractsLibrary currently describes repository-based pre-release consumption; inspect each contract's spec, tests, validator source and off-chain builder. Do not assume an npm package exists or that all catalogue contracts are complete.

## cardano-init starting pattern

Use the current supported command shown by upstream. The current documented pattern is:

```bash
cardano-init --name lenspay-protocol --on-chain aiken --off-chain meshjs --devnet yaci
```

Then enter the generated directory, inspect its generated `AGENTS.md` and README, run `cardano-init doctor`, and execute its baseline `just build` and `just test` before modifying anything. On Windows, if installation is needed, use the official install instructions. Do not pipe an unverified script from an unofficial source. The generated protocol brief may need to be reconciled with the root LensPay `AGENTS.md`; do not overwrite tool-specific instructions.

## Cardano/eUTxO principles

- Understand UTxOs, datums, redeemers, reference inputs, minting policies, validators and transaction context before composing contracts.
- Treat each validator as an on-chain predicate enforced by the ledger; off-chain builders construct transactions but do not establish security.
- Define the transaction invariants the validator must enforce.
- Test accepted and rejected transactions, including boundary values and adversarial inputs.
- Do not assume separate wallet/settings/vesting primitives can be merged into one UTxO.
- Prefer genuine composition of library validation predicates and off-chain helpers where the module specs permit it.
- Pin the ContractsLibrary commit/submodule and document the exact module, spec version and integration strategy.

## Wallet and signing

Use CIP-30 for browser wallet connection and user-approved signing. The browser wallet keeps its keys with the user and prompts the user to approve signatures. Verify wallet ownership through a fresh single-use challenge if wallet identity is used for authentication. Verify that the signed transaction corresponds to the proposal the user reviewed. Do not request or store wallet seed phrases.

## Stablecoin rules

- Asset identity is network + policy ID + asset name (and required metadata), not ticker symbol.
- Store quantities in base units and use integer/bigint/string-safe arithmetic.
- Verify exact decimals and token identifier from an authoritative source.
- Do not assume a mainnet asset exists on Preprod or a local devnet.
- Use a clearly identified test asset on local/test environments if no official test asset is available.
- Keep `NETWORK`, asset IDs, provider endpoints and confirmation policy in validated config.
- Never mix test and production configuration.

USDCx was announced on Cardano mainnet; that fact does not prove a matching testnet asset or the exact asset ID for this project. Verify current issuer/network documentation before configuration.

## Payment implementation sequence

1. Create a reproducible protocol scaffold with cardano-init.
2. Run the generated example and save baseline output.
3. Select a local devnet workflow and fund only test wallets.
4. Confirm the exact asset strategy.
5. Implement a basic wallet-approved payment path before policy complexity.
6. Record the payment proposal and exact intended transaction details.
7. Build transaction with reviewed SDK/API.
8. Have user's CIP-30 wallet sign.
9. Submit through configured provider.
10. Monitor and independently verify transaction details.
11. Apply environment-specific confirmation policy.
12. Reconcile application payment state with chain evidence.
13. Add mandate/validator restrictions only after their spec and test cases are clear.

## ContractsLibrary procedure

For every candidate module:

1. Read its implementation-independent spec.
2. Read on-chain source and existing tests.
3. Read off-chain builder and README.
4. Check current status, release maturity and known issues.
5. Determine whether LensPay needs `use`, `compose` or `fork` consumption.
6. Document exactly which predicates/helpers are composed and why.
7. Write positive and negative validator tests before integration.
8. Verify resulting transaction constraints and cost limits.
9. Record pinned commit and limitations.

Never claim a contract is audited, battle-tested or production-safe without verifiable independent evidence.

## Quality gate

A payment is not “paid” when built, signed or submitted. It is settled only after independent chain verification satisfies the defined policy. A security limit must be enforced by a trusted server/validator boundary, not just a hidden button or prompt instruction.
