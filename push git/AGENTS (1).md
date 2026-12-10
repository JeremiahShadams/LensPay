# AGENTS.md — LensPay Engineering Contract

## 1. Mission

Build **LensPay**, a camera-first visual agentic stablecoin payment platform. A user scans an authenticated merchant QR code or photographs an invoice; the system extracts relevant details, verifies the payment request, prepares a policy-checked payment, obtains required authorization, submits the transaction, verifies settlement, and produces a receipt.

**Product promise:** *See it. Understand it. Pay it.*

Do not turn LensPay into a generic crypto wallet, an AI chatbot with a transfer button, an invoice OCR demo, or a static dashboard. The defining capability is a secure, auditable path from a real-world payment request to verified stablecoin settlement.

## 2. Non-negotiable trust model

The system must preserve these boundaries:

1. **Computer vision extracts; it does not authenticate.** OCR, image models and QR decoders can be wrong or manipulated. Their output is untrusted input.
2. **Merchant verification authenticates instructions.** Payment execution requires a registered merchant and a valid, unexpired, non-replayed signed payment request (or another explicitly approved trusted mechanism).
3. **The agent proposes; it does not possess financial authority.** The LLM cannot access private keys, raw signing secrets, arbitrary wallet operations, or unrestricted transaction submission.
4. **The policy engine evaluates deterministically.** Merchant, asset, network, amount, budget, expiry and authorization rules are enforced outside the model.
5. **The wallet/signer authorizes.** The MVP requires explicit user approval using a supported wallet interface.
6. **The chain provides settlement evidence.** A frontend callback, agent statement, API request or transaction submission is not proof of settlement.
7. **The backend coordinates and records.** It owns product workflow state, authorization records, idempotency and the application ledger. Chain facts must be reconciled against independently queried on-chain evidence.

Never infer or fabricate a recipient address from an invoice image. A photograph may contain a visible address, but that does not make it trustworthy. If payment instructions cannot be authenticated, stop and require human review.

## 3. Product scope

### MVP: one complete vertical slice

- Wallet-connected user in a supported Cardano environment.
- Registered demo merchant.
- Merchant-created signed payment request, exposed through a QR/deep link.
- Mobile camera capture and image upload.
- QR decoding and invoice text extraction.
- Structured, confidence-labelled extraction with user correction.
- Server-side merchant-signature, expiry, replay and asset/network checks.
- Agent-generated payment proposal using typed tools.
- Deterministic spending-policy evaluation.
- Explicit user approval/signing through the supported wallet flow.
- Cardano transaction submission and independent confirmation tracking.
- Receipt and payment history.
- Tests for valid, invalid, duplicate and failure paths.

### Explicitly defer

- Autonomous custodial wallets or server-held user seed phrases.
- Unrestricted agent signing.
- Multi-chain production support.
- Product-photo shopping and merchant catalogue aggregation.
- Cross-chain bridges.
- Fiat off-ramps and regulated custody.
- Recurring unattended payments.
- General-purpose business treasury automation.
- Production handling of customer funds.

Do not expand MVP scope without updating `docs/PRODUCT_SPEC.md`, the risk register and acceptance criteria.

## 4. Architecture baseline

Start with a **modular monolith plus a separate durable worker**. Extract independent services only when load, security isolation or operational requirements justify it.

Recommended logical modules:

- `identity`: wallet ownership challenge, sessions and user identity.
- `merchant`: merchant profiles, signing-key registry, key rotation/revocation.
- `capture`: upload validation, private image storage and capture metadata.
- `vision`: QR decoding, OCR, document classification and field extraction.
- `payment-requests`: canonical request schema, signature verification, expiry and replay protection.
- `agent`: orchestration, context assembly and typed tools.
- `policy`: deterministic spending rules and approval decisions.
- `wallet`: wallet connection and signing boundary.
- `payments`: payment intent, lifecycle and internal ledger.
- `cardano`: Cardano-specific transaction building, submission and chain queries.
- `settlement`: confirmation tracking and reconciliation.
- `notifications`: receipts and merchant webhook delivery.
- `audit`: append-only records of sensitive operations.

Keep domain logic independent of Cardano SDK types. Expose Cardano capabilities through a chain adapter, but do not flatten important eUTxO differences into a misleading lowest-common-denominator API. A second chain is not part of MVP.

## 5. Skills: when to load them

Before substantial work, read the matching skill's `SKILL.md`. Read more than one when a task crosses subsystem boundaries.

| Skill | Load when |
|---|---|
| `lenspay-product-and-ux` | Product scope, user flows, screens, visual system, onboarding, responsive UI |
| `lenspay-integrated-architecture` | Domain boundaries, APIs, persistence, queues, integration contracts, architecture changes |
| `lenspay-computer-vision` | Camera, uploads, QR, OCR, invoice parsing, extraction confidence, document validation |
| `lenspay-agent-orchestration` | Agent workflows, tool schemas, model providers, policy evaluation, human approval |
| `lenspay-stablecoin-and-cardano` | Wallets, stablecoins, CIP-30, Aiken, cardano-init, ContractsLibrary, transaction/UTxO logic |
| `lenspay-security-and-reliability` | Threat modelling, auth, keys, authorization, privacy, idempotency, retries, failure recovery |
| `lenspay-testing-and-documentation` | Test plans, test implementation, docs, ADRs, release checks, deployment evidence |
| `continuous-micro-commit-and-push` | Git status inspection, granular commits, safe staging, prompt pushes, recovery and session Git reporting |

## 6. Required working method

For every non-trivial task:

1. **Inspect:** inspect repository state, existing code, `AGENTS.md`, relevant docs and installed dependencies. Never assume the repository is empty.
2. **Understand:** state the user outcome and acceptance criteria. Identify assumptions and unresolved decisions.
3. **Load skills:** read relevant skill files and follow their workflows.
4. **Research:** use official, current documentation for external SDKs, Cardano tooling, wallet APIs, token identifiers and security-sensitive behaviour. Do not invent APIs.
5. **Plan:** identify files, data contracts, state transitions, error paths, tests and documentation changes before editing.
6. **Implement:** build a vertical slice, not disconnected mock screens or a large unverified code dump.
7. **Verify:** run relevant formatting, lint, type checks, tests and build commands. Inspect actual behaviour.
8. **Document:** update the affected docs and ADRs.
9. **Version-control:** after each independently complete, coherent change, load `skills/continuous-micro-commit-and-push/SKILL.md`, inspect the diff, stage only intended files/hunks, commit with a Conventional Commit message, and promptly push to the already-configured authorized upstream when repository policy permits. Do not force-push, publish secrets, overwrite others' work or claim an unverified push.
10. **Report:** distinguish implemented, tested, deployed, simulated and still-planned work; also report commits created/pushed and any local commits still unpushed.

For a small isolated change, keep tests and review proportionate; do not create ceremony that does not reduce risk. Commit a small change separately when it is intentionally complete and independently understandable, but do not commit every intermediate keystroke or split an inseparable implementation into broken states.

## 7. Product and visual standards

Use `assets/mobile-fintech-design-reference.webp` as the visual direction: warm/off-white surfaces, bold editorial typography, restrained lime-green primary actions, generous whitespace, clear hierarchy and occasional distinctive 3D illustration. Adapt these principles; do not copy screens, logos, text or proprietary visual assets.

Design mobile-first because camera capture is central. Build desktop/merchant screens responsively. Every interactive control must work. Provide loading, empty, error, pending, rejected, review-required and success states. Do not show “paid” before independent settlement verification.

## 8. Data and money rules

- Never use JavaScript floating-point numbers for token amounts.
- Store token quantities as integer base units (or a rigorously specified decimal representation) and retain token decimal metadata.
- Never compare or combine assets by symbol alone. Use network + policy/contract identifier + asset name/identifier.
- Use canonical serialization for signed payloads and verify signatures with a vetted implementation.
- Make payment request IDs, nonces and idempotency keys unique and persist their use.
- Model refunds as separate outbound transactions, not reversals of irreversible transfers.
- Separate payment intent, authorization, submission, confirmation and settlement states.
- Make all state transitions explicit and validate them server-side.

## 9. Security invariants

- Never send private keys, seed phrases or signing secrets to an LLM, browser analytics, logs or source control.
- The MVP uses user-controlled CIP-30 signing; server-side autonomous signing is deferred until separately designed and reviewed.
- Validate wallet ownership with a fresh, single-use challenge; do not trust a connected address supplied by the browser alone.
- Treat images, OCR text, QR content, filenames, document metadata and model output as untrusted.
- Prevent prompt injection in documents from changing agent instructions or tools.
- Allowlist accepted networks, assets, merchant keys and transaction shapes.
- Verify payment requests server-side before making a proposal.
- Recheck critical conditions immediately before transaction signing/submission.
- Use least privilege, request size limits, rate limits, private object storage, secret management and audit logging.
- Do not claim production readiness, audit status, legal compliance or security guarantees without evidence and appropriate independent review.

## 10. State ownership and sources of truth

- **Merchant signature registry:** authoritative source for which merchant public keys are trusted and their validity periods.
- **Signed payment request:** authoritative merchant instruction set, subject to signature, expiry, nonce, replay, merchant and asset/network verification.
- **OCR/vision result:** untrusted extracted observation; never authoritative for payment recipient or amount without validation.
- **Policy engine:** authoritative decision for application-level mandate eligibility.
- **Wallet signature:** evidence that the wallet approved the exact transaction body; verify against the expected transaction and wallet address.
- **Blockchain:** authoritative source for on-chain transaction inclusion and confirmation/finality evidence.
- **Application database:** authoritative source for application workflow, merchant, user, payment intent, idempotency and audit records.
- **Reconciliation:** process that brings application records into agreement with verified chain facts; never overwrite contradictory evidence silently.

## 11. Payment state model

Use an explicit state machine. Suggested states:

`CREATED → CAPTURED → EXTRACTED → VERIFIED → PROPOSED → AWAITING_AUTHORIZATION → AUTHORIZED → SUBMITTED → CONFIRMING → SETTLED`

Alternative terminal or exception states:

`REJECTED`, `EXPIRED`, `CANCELLED`, `FAILED`, `REQUIRES_REVIEW`, `RECONCILIATION_REQUIRED`.

Do not force every payment through every state if the flow differs. Define allowed transitions and event ownership. A submitted transaction is not settled. A confirmation policy must be documented per target network/environment.

## 12. Definition of done

A feature is done only when applicable acceptance criteria are met, code is integrated, relevant tests have actually run, error states are handled, security boundaries are preserved and documentation reflects the implementation.

At minimum, report:

- Files changed.
- Behaviour implemented.
- Commands/tests executed and their actual result.
- Relevant screenshots, transaction IDs or logs when appropriate.
- Known limitations and unverified assumptions.
- Follow-up work.

Never claim tests passed, a transaction settled, a contract deployed, or a feature completed unless that was observed and verified.

## 13. Repository hygiene

- Keep secrets in ignored environment files and provide `.env.example` with placeholders only.
- Pin or lock dependency versions and commit the lockfile.
- Pin external contract-library revisions/commits after review.
- Keep generated code and vendor code clearly identified.
- Do not overwrite an existing `AGENTS.md` generated by `cardano-init`; reconcile it with this root contract and preserve any tool-specific instructions.
- Avoid duplicate skill directories. `skills/` in this kit is the canonical source; copy it into the agent-specific discovery directory only when required.


## 14. Continuous Git change control

The user expects a granular, chronological development history and prompt remote pushes. The canonical instructions are in `skills/continuous-micro-commit-and-push/SKILL.md`; load and follow that skill whenever repository files change.

The standing push instruction applies only to an already-configured, authorized remote and the intended current working branch. Respect branch protection and pull-request requirements. Never create a remote, force-push, rewrite shared history, stage secrets, or include another contributor's uncommitted work. If no upstream is configured or a push is blocked, preserve the local commit and report the exact status.
