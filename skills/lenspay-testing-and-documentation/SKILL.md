---
name: lenspay-testing-and-documentation
description: Define and execute LensPay tests, visual QA, Cardano integration checks, acceptance gates, operational documentation, ADRs and evidence-based completion reports. Use for feature verification and releases.
---

# LensPay Testing and Documentation Skill

## Mission

Ensure that LensPay works end to end and that claims about functionality are supported by executed evidence. Documentation is part of implementation, not a final polish task.

## Activate when

- Defining acceptance criteria or test strategy.
- Implementing or changing a feature.
- Running local/devnet/Preprod checks.
- Preparing a hackathon submission, demo or deployment.
- Updating API, architecture, security or operational documentation.

## Test layers

- Unit: pure domain rules, amount conversion, signature and state helpers.
- Integration: database, merchant registry, queues, OCR adapter and chain provider adapter.
- Contract/validator: valid and invalid transaction contexts, boundary conditions and composition.
- API: auth, request validation, status transitions, idempotency and error contracts.
- UI/component: camera states, extracted/verified distinction, approval and pending/failure views.
- End-to-end: capture → extract → verify → proposal → policy → wallet approval → submit → confirm → receipt.
- Security: prompt injection, malicious QR, replay, forged merchant signature, over-limit transaction, upload abuse and authorization bypass.

## Minimum test matrix

### Vision

- Clear, skewed, rotated, blurred, low-light and incomplete invoice.
- QR absent, invalid, tampered or replayed.
- OCR and signed request mismatch.
- Prompt injection embedded in image/document.

### Payment and policy

- Correct merchant, asset, network, amount and expiry.
- Altered signature, revoked key, expired request, duplicate nonce.
- Under/over amount, unsupported asset/network, wrong recipient.
- Within-limit, over-limit, merchant not allowlisted, expired/revoked mandate.

### Chain and settlement

- Wallet disconnect, rejected signature, malformed transaction, insufficient funds/fees.
- Submit timeout with unknown result.
- Duplicate observation, delayed confirmation, provider outage and worker restart.
- Transaction on wrong network or using wrong token.
- Payment submission success followed by database update failure.

## Verification discipline

1. Inspect available scripts and test framework; do not invent commands.
2. Add tests for the behaviour and failure modes.
3. Run focused tests during development.
4. Run lint/type-check/unit/integration/build before declaring complete.
5. Run local devnet/Preprod tests for Cardano functionality.
6. Capture evidence: command, exit status, logs, test IDs, tx IDs and environment.
7. Distinguish not run, skipped, failed and passed.

For the Cardano scaffold, preserve generated commands and verify current tool output. `cardano-init` documents `cardano-init doctor`, `just build` and `just test`; run them from the generated protocol directory where available.

## Documentation set

Keep only relevant, maintained files:

- `README.md` — overview, quick start, supported scope.
- `docs/PRODUCT_SPEC.md` — users, flows, requirements and exclusions.
- `docs/ARCHITECTURE.md` — modules and boundaries.
- `docs/DESIGN.md` — design system and UX.
- `docs/DATABASE.md` — schema and migrations.
- `docs/API.md` — API contracts.
- `docs/SECURITY.md` and `docs/THREAT_MODEL.md` — security posture.
- `docs/TESTING.md` — test commands and scenarios.
- `docs/DEPLOYMENT.md` — deploy/runbook.
- `docs/DECISIONS/ADR-*.md` — major trade-offs.
- `CHANGELOG.md` — meaningful user-visible or architectural changes.

Update documents when implementation changes. Do not create empty docs or duplicate the same facts in multiple sources.

## Completion report format

Report:

- What changed.
- Acceptance criteria met/not met.
- Commands actually run and exact outcomes.
- Tests skipped and reasons.
- Environment and testnet used.
- Transaction IDs/deployment references where applicable.
- Known limitations and remaining risks.
- Documentation updated.

## Quality gate

No statement such as “works”, “deployed”, “passed”, “settled”, “secure” or “complete” without evidence appropriate to that claim. A frontend mock is not an integration test; a submitted transaction is not a settled payment; a compiling validator is not an audited contract.
