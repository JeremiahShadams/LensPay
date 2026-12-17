# LensPay Risk Register

## Purpose

Tracks identified risks, their severity, likelihood, mitigation, and owner. Reviewed before each release gate. Does not constitute an audit or security certification.

## Risk categories

- **Security** — key exposure, replay, spoofing, unauthorized spending.
- **Reliability** — duplicate submission, worker restart, provider outage, lost API response.
- **Scope** — multi-chain creep, EVM features in Cardano MVP, custodial signing.
- **Data** — floating-point money, asset confusion by ticker, PII in images/on-chain.
- **Operational** — missing testnet asset, provider API changes, contract maturity.

## Risks

| ID | Category | Risk | Likelihood | Impact | Mitigation | Owner |
|----|----------|------|------------|--------|------------|-------|
| R-01 | Security | Merchant private key exposed in repo or logs | Low | Critical | Keys kept out of repo; demo key generated in-memory at API startup; production uses HSM/KMS design | Platform |
| R-02 | Security | Replayed payment request / nonce reuse | Medium | High | DB unique constraint on nonce/requestId; checked server-side every prepare and before submission | API |
| R-03 | Security | OCR/QR output treated as payment authority | Medium | High | OCR/QR marked untrusted; recipient/amount only from verified signed request | Vision + API |
| R-04 | Security | Floating-point money arithmetic | Low | Critical | Base-unit integer strings; BigInt comparison; no `Number` for amounts | All |
| R-05 | Security | Asset confusion by ticker alone | Low | High | Asset = network + policyId + assetNameHex; ticker never used for identity | Policy + Adapter |
| R-06 | Reliability | Duplicate payment submission after timeout | Medium | High | Idempotency keys; query chain evidence before resubmit; refund = new tx | Worker + API |
| R-07 | Reliability | Worker restart loses in-flight job | Medium | Medium | Durable BullMQ queue; persistent cursor/checkpoint; idempotent consumers | Worker |
| R-08 | Reliability | Provider/indexer outage | Medium | Medium | Bounded polling + retry; backfill on recovery; `RECONCILIATION_REQUIRED` state | Worker |
| R-09 | Scope | EVM/vAevum features creep into Cardano MVP | Medium | High | Explicit ADR-007; AGENTS.md §1.1; code review gate; no viem/ethereum in Cardano app | All |
| R-10 | Scope | Custodial/server-held signing introduced | Low | Critical | AGENTS.md §9 explicitly defers; code review rejects server key storage | Platform |
| R-11 | Data | PII or raw documents stored on-chain | Low | Medium | No documents on-chain; private storage only; retention/deletion policy | Capture |
| R-12 | Operational | No verified testnet stablecoin on Preprod | Medium | High | Use clearly labelled demo native asset on local devnet; never describe as USDC/USDCx | Platform |
| R-13 | Operational | ContractsLibrary module incomplete for mandate | Medium | Medium | Reduce scope or build narrowly scoped original validator with tests; do not fake composition | Platform |

## Acceptance gates tied to risks

- Gate 4 (payment request verification) mitigates R-02, R-03.
- Gate 6 (policy boundaries) mitigates R-04, R-05.
- Gate 10 (wallet approval) mitigates R-01, R-10.
- Gate 11 (monitoring/reconciliation) mitigates R-06, R-07, R-08.
- Gate 13 (test matrix) covers R-02 through R-08 adversarial cases.
