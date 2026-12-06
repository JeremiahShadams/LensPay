# LensPay Build Guide

**Purpose:** A sequential build manual for the first complete LensPay vertical slice: **scan a merchant QR or photograph an invoice → verify a signed payment request → prepare an agent proposal → evaluate policy → obtain user wallet approval → submit a Cardano test transaction → verify settlement → issue a receipt.**

This guide is intentionally staged. Do not build product photo shopping, unattended agent signing, bridges or multiple chains until this vertical slice passes its acceptance gate.

> **Important:** This document is a build specification, not proof that the application exists. Exact SDK APIs, package versions, Cardano tool registries, contract status and asset identifiers must be rechecked at implementation time. Pin the versions and commits actually used. Use local devnet/testnet and test assets only.

---

## 0. Before touching code: confirm scope and constraints

### 0.1 Read first

- `AGENTS.md`
- `docs/PRODUCT_SPEC.md`
- `docs/ARCHITECTURE.md`
- `docs/PAYMENT_AND_DATA_CONTRACTS.md`
- All eight skills under `skills/` relevant to the task.

### 0.2 Confirm the implementation choices

Use these defaults unless repository evidence or official docs show a compatibility issue:

| Concern | Starting choice |
|---|---|
| Frontend | Next.js App Router + TypeScript |
| API | Node.js + TypeScript + Fastify (separate app) |
| Worker | Node.js + TypeScript process |
| Database | PostgreSQL |
| DB toolkit | Drizzle ORM + migrations, or existing project standard; choose one and record it |
| Queue | Redis + BullMQ for durable background processing |
| Shared contracts | Zod schemas and inferred TypeScript types |
| Camera | Browser MediaDevices API |
| QR | Browser QR decoder (evaluate maintained `@zxing/browser` or equivalent) |
| Image processing | `sharp` in worker where needed |
| OCR | Pluggable provider; start with local OCR or a reviewed provider adapter |
| Agent | Typed workflow/orchestrator; add LangGraph only if it provides real workflow value |
| Cardano scaffold | `cardano-init` with Aiken + MeshJS + Yaci, if current registry reports them available |
| On-chain tests | Generated Aiken test setup and devnet end-to-end tests |

Do not install all candidate tools blindly. Check Node/package compatibility, library status, licensing and maintenance first. Pin versions in lockfiles.

### 0.3 Write ADRs

Before implementation, create:

- `docs/DECISIONS/ADR-001-modular-monolith.md`
- `docs/DECISIONS/ADR-002-signed-payment-request.md`
- `docs/DECISIONS/ADR-003-cardano-network-and-test-asset.md`
- `docs/DECISIONS/ADR-004-ocr-provider-and-image-retention.md`
- `docs/DECISIONS/ADR-005-wallet-identity-and-signing.md`
- `docs/DECISIONS/ADR-006-payment-idempotency-and-recovery.md`
- `docs/DECISIONS/ADR-007-on-chain-policy-composition.md` (complete only after source review)

Each ADR must record context, options, decision, trade-offs and consequences.

**Gate 0:** Product scope is one invoice/QR-to-payment flow, the trust boundaries are understood, and no unresolved decision permits the AI to sign or choose an unverified recipient.

### 0.4 Continuous Git workflow

Read `skills/continuous-micro-commit-and-push/SKILL.md` before making repository changes. Inspect the initial branch, remotes, upstream and working-tree status. Preserve all pre-existing changes.

As each independently complete implementation or documentation increment is verified, review its diff, stage only the intended files/hunks, create a descriptive Conventional Commit, and push promptly to the already-configured authorized upstream when permitted. Keep tightly coupled files together when they form one logically complete change. Do not commit intermediate broken states or manufacture commits to reach a quota.

Never stage `.env` secrets, wallet seed phrases, private keys, real user documents, local databases or build artefacts. Never force-push, rewrite shared history, bypass branch protection or silently discard local commits. If the repository has no configured remote/upstream, continue with local commits if appropriate and report that they remain unpushed; do not invent or create a remote. At each milestone, report the commit(s), push status and any checks performed.

The kit itself may be copied into a new repository before its first commit; inspect that repository's Git state first and do not assume it is already connected to a remote.

---

## 1. Prepare the Windows development environment

Use PowerShell. WSL2 is acceptable if a Cardano tool or Docker workflow requires it; document which shell owns each command. Do not mix Windows and WSL Node installations accidentally.

### 1.1 Install/check prerequisites

Install Git, Docker Desktop with WSL2 integration, Node.js current LTS, and VS Code using official download pages. Then open a new PowerShell terminal and verify:

```powershell
git --version
node --version
npm --version
docker --version
docker compose version
```

The current Next.js installation documentation specifies a Node.js minimum of 20.9; use a supported current LTS and verify dependencies against it rather than pinning an outdated runtime.

Install pnpm:

```powershell
npm install --global pnpm
pnpm --version
```

If an existing repository already has a package manager/lockfile, preserve it rather than introducing another.

### 1.2 Create the repository

From the parent folder where you keep projects:

```powershell
mkdir lenspay
cd lenspay
git init
mkdir apps, packages, docs, skills
```

Copy this kit's `AGENTS.md`, `BUILD_GUIDE.md`, `docs/`, `skills/` and `assets/` into the repository root. If a repository already exists, inspect it first and merge files carefully; never overwrite existing working configuration without review.

Create a root `pnpm-workspace.yaml`:

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

Create a root `package.json` with workspace scripts after the app packages exist. Do not invent root scripts that point to missing package scripts.

### 1.3 Scaffold the web application

Use the official Next.js App Router setup. From the repository root:

```powershell
pnpm create next-app@latest apps/web --yes
```

Review the generated options and package scripts. Ensure TypeScript, App Router, ESLint and Tailwind are configured. Start it:

```powershell
pnpm --dir apps/web dev
```

Open `http://localhost:3000`. Save the working baseline before changing the design.

### 1.4 Create API and worker packages

Create `apps/api` and `apps/worker`. Each must have its own `package.json` and TypeScript configuration. The API should expose health/readiness endpoints before business functionality is added. The worker should start and report readiness without processing jobs.

Suggested package responsibilities:

```text
apps/
  web/       Next.js UI and browser wallet/camera integration
  api/       Fastify HTTP API and application use-cases
  worker/    OCR, chain monitoring, reconciliation and delivery jobs
packages/
  contracts/ Shared Zod schemas and event contracts
  domain/    Pure domain types, policies and state transitions
  db/        PostgreSQL schema, migrations and repositories
  storage/  Private object-storage interface and local adapter
  cardano/   Cardano adapter boundary and implementation
```

For the first version, do not split every domain module into a separate package. Extract a package only when shared usage or clear ownership justifies it.

### 1.5 Root scripts and conventions

Add root scripts for at least:

- `dev` — start web, API and worker in the documented way.
- `build` — production build all applications/packages.
- `lint` — lint all applicable packages.
- `typecheck` — typecheck all packages.
- `test` — run automated tests.

Use one formatter/linter strategy consistently. Commit the package manager lockfile. Add `.editorconfig`, `.gitignore` and `.env.example`.

**Gate 1:** A fresh clone can install dependencies and start the web app, API health endpoint and idle worker using documented commands.

---

## 2. Start local infrastructure

Create `docker-compose.yml` for local PostgreSQL and Redis only. Pin tested image tags instead of `latest`.

Illustrative service requirements:

- PostgreSQL: persistent named volume, local-only port, healthcheck, database/user/password from local environment.
- Redis: persistent volume if required by the selected queue mode, healthcheck, local-only port.

Create `.env.example` with placeholders:

```dotenv
NODE_ENV=development
DATABASE_URL=postgresql://lenspay:lenspay_local_only@localhost:5432/lenspay
REDIS_URL=redis://localhost:6379
APP_BASE_URL=http://localhost:3000
API_BASE_URL=http://localhost:4000
PRIVATE_UPLOAD_DIR=./.local-data/uploads
MAX_UPLOAD_BYTES=10485760
CARDANO_NETWORK=preprod
CARDANO_PROVIDER_URL=
CARDANO_PROVIDER_API_KEY=
CARDANO_ASSET_POLICY_ID=
CARDANO_ASSET_NAME_HEX=
CARDANO_ASSET_DECIMALS=
MERCHANT_KEY_REGISTRY_MODE=local-demo
VISION_PROVIDER=local
VISION_API_KEY=
```

Do not commit `.env`. Never put a private wallet seed, mnemonic, private key or production credential in this file. `CARDANO_ASSET_*` must remain blank until the exact test asset is verified.

Start services:

```powershell
docker compose up -d
docker compose ps
```

Verify PostgreSQL and Redis health. Add a `docker compose down` command to the developer README; do not use volume deletion casually because it destroys local data.

**Gate 2:** API can connect to PostgreSQL/Redis, and migrations can run from an empty database.

---

## 3. Define shared domain contracts before implementation

Implement Zod schemas in `packages/contracts` and pure business rules in `packages/domain`.

Required types/schemas:

- `NetworkId`
- `AssetId` (network + policy ID + asset name for Cardano)
- `Merchant`
- `MerchantSigningKey`
- `SignedPaymentRequest`
- `InvoiceExtraction`
- `PaymentProposal`
- `PolicyEvaluation`
- `PaymentIntent`
- `AuthorizationRecord`
- `ChainTransactionObservation`
- `PaymentReceipt`
- `AuditEvent`

Use `amountBaseUnits` as a base-unit integer represented in a safe form (BigInt internally; decimal string over JSON). Never serialize a JavaScript BigInt directly without an explicit JSON conversion strategy. Do not use floating point for money.

Define an explicit payment transition function in the domain package. It must reject impossible transitions and must not accept a client/LLM-supplied status update as authority.

**Gate 3:** Schema tests validate good and bad fixtures; monetary conversion tests cover zero, minimum unit, large amount, decimals and invalid input.

---

## 4. Implement merchant-signed payment requests

This is the trust foundation for the invoice flow.

### 4.1 Merchant registry

Create merchant records containing:

- Stable merchant ID.
- Display name and status.
- Verification status and verification evidence.
- Signing-key IDs and public keys.
- Key validity dates/status/revocation.
- Supported networks/assets.
- Created/updated timestamps.

For local development, seed one clearly labelled demo merchant with a test signing keypair. Keep the private key outside the repository and use test-only values. Production key generation/storage/rotation requires a separate security design.

### 4.2 Signed request format

Use the domain contract in `docs/PAYMENT_AND_DATA_CONTRACTS.md`. The signed payload must include all payment-critical fields: request ID, merchant ID, invoice reference, network, exact asset identity, amount in base units, recipient, created/expiry time, nonce and key ID.

Choose a standard canonical JSON serialization (RFC 8785 is a reference) and a vetted signing implementation. Do not sign arbitrary pretty-printed JSON. Ensure the signature covers the exact canonical payload and is verified against the registered merchant key.

### 4.3 QR/deep-link format

Prefer a short HTTPS/deep-link containing an opaque payment request ID, not an untrusted raw recipient address. The app retrieves the request from the LensPay API and verifies the merchant signature and all policies. If offline/self-contained QR payloads are required later, define size limits and versioning separately.

### 4.4 Replay/expiry

Use a unique request ID and nonce. In a database transaction, reject requests whose nonce/request has already been consumed for a payment. Check merchant key status and request expiry every time the payment is prepared and again immediately before authorization/submission.

**Gate 4:** A valid request passes; modified amount, recipient, asset, network, expired request, revoked key and replayed nonce fail. Tests must prove this.

---

## 5. Build camera capture, QR and invoice extraction

### 5.1 Frontend capture

Build a mobile-first capture screen with:

- Camera permission explanation.
- Live preview where supported.
- QR detection/scan frame.
- Take-photo control.
- Flash control only where supported.
- Image upload fallback.
- Preview/retake.
- Upload/progress state.
- Clear error if camera permission/device access is unavailable.

Use `getUserMedia` only in a secure context (localhost/HTTPS) and stop camera tracks when the component unmounts or the user leaves the screen. Do not assume all browsers expose torch control.

### 5.2 QR decoding

Use a maintained QR decoder behind a small interface. The decoder returns raw content only. It must not navigate to arbitrary links automatically or execute payment actions. Parse only explicitly supported LensPay payment-reference formats; reject unknown schemes/domains and oversized payloads.

### 5.3 Upload API

Implement:

- Authenticated upload initiation.
- MIME/magic-byte/file-size validation.
- Rate limit and per-user quota.
- Private object storage.
- Random server-generated storage keys.
- File metadata record.
- Durable document-processing job.
- Upload status endpoint.

Never store uploaded invoices in a public static directory. Do not trust filename or browser MIME alone.

### 5.4 OCR/extraction adapter

Define a `DocumentExtractor` interface with a normalized response. Use one initial OCR/provider implementation after measuring its installation, privacy, cost and quality. A local OCR engine can provide a no-key development path; a multimodal vision provider can be an optional adapter, not a hard dependency.

Extract merchant name, invoice number, dates, currency, visible total and line items where possible. QR decoding is separate from OCR. Return field-level confidence and unresolved/mismatched values.

Do not infer recipient address from ordinary OCR. Do not call an invoice authentic based on visual appearance. Store enough provenance to show where a field came from, but avoid retaining unnecessary raw personal data.

### 5.5 Human correction

Render extracted data with clear labels: “Read from image”, “Verified merchant request”, “Missing” and “Needs review”. A user correction must be recorded separately from the original extraction and must not modify the signed merchant request.

**Gate 5:** Synthetic invoice fixtures and camera/upload tests verify extraction, QR parsing, bad-file rejection and mismatch handling. A low-confidence or contradictory result blocks auto-proposal.

---

## 6. Build the deterministic payment policy engine

The policy engine must be pure domain logic where feasible and independently unit-tested.

Inputs:

- Authenticated user identity.
- Verified payment request.
- Supported asset/network configuration.
- Current spending policy/mandate.
- Current time.
- Previous consumption/ledger records.

Outputs:

- `ALLOW_USER_APPROVAL`.
- `DENY`.
- `REQUIRES_REVIEW`.

Return machine-readable reason codes, not only natural-language messages. Example checks:

- Merchant allowlisted and active.
- Request signature valid.
- Request unexpired.
- Request/nonce unused.
- Network supported.
- Asset allowlisted.
- Amount within per-payment limit.
- Cumulative budget sufficient.
- Mandate active and unrevoked.

The MVP returns `ALLOW_USER_APPROVAL`, never an unrestricted autonomous authorization. The wallet approval remains required.

**Gate 6:** Boundary tests prove exactly-at-limit, one-unit-over-limit, expired and revoked mandate, unknown merchant, unsupported asset/network and duplicate invoice behaviour.

---

## 7. Build the agent as a controlled orchestrator

Start with a deterministic workflow that calls an LLM only for natural-language intent interpretation/explanation and optional document reasoning. Do not use the LLM for amount arithmetic, signature verification, merchant trust, replay detection or spending authorization.

Implement typed tools such as:

- `get_verified_payment_request(requestId)`
- `get_spending_policy(userId)`
- `evaluate_payment(requestId, userId)`
- `create_payment_proposal(requestId, userId)`
- `request_user_approval(proposalId)`
- `get_payment_status(paymentId)`

The backend derives user identity from the authenticated session; never trust a `userId` supplied by model output. Do not expose arbitrary transaction submission or signing tools. Proposal creation must be idempotent. Agent timeouts must not lose the persisted workflow state.

The UI must present the verified payment data and policy result, not simply the model's prose. If AI provider is unavailable, user can still complete a basic deterministic payment flow without AI, subject to the product design.

**Gate 7:** Agent tool tests cover malformed input, unauthorized request, prompt injection, duplicate invocation, model timeout and over-limit payment. The model cannot mark the payment as authorized/settled.

---

## 8. Create the Cardano protocol project

### 8.1 Verify current toolchain

Read the current `cardano-init` README and run its help/registry commands. The upstream project documents a scaffold pattern for Aiken, MeshJS and Yaci:

```powershell
npx cardano-init help
npx cardano-init list
```

If the selected tools are listed as available, generate the protocol workspace from the LensPay repository root:

```powershell
npx cardano-init --name protocol --on-chain aiken --off-chain meshjs --devnet yaci
```

If `npx` is unavailable for the current published release, follow the official installation instructions in the source register. Do not copy an unofficial installer.

Enter the generated directory:

```powershell
Set-Location .\protocol
cardano-init doctor
just build
just test
```

Inspect every generated file, especially `AGENTS.md`, `README.md`, `.env`, `Justfile`, on-chain, off-chain and devnet folders. Save the baseline test result before changing anything. Keep the generated protocol brief and root LensPay brief consistent; do not overwrite one with the other.

### 8.2 Understand the example

Read the generated example end to end:

- How the validator is written.
- How the blueprint is generated.
- How transaction builders consume the blueprint.
- How wallets/providers are configured.
- How devnet tests are executed.
- How test wallets are funded.

Do not begin by implementing the final mandate. First reproduce the generated example and understand the whole toolchain.

### 8.3 ContractsLibrary integration

Review `https://github.com/input-output-hk/contracts-library` at a pinned commit/revision. Its documented consumption modes include using a complete contract, composing lower-level on-chain validation/helper functions with off-chain builders, or forking a module. Inspect each candidate contract's spec, source, tests, off-chain implementation and release maturity. Do not assume a package is published or audited.

If using a Git submodule, record the exact commit in the repository. Do not track a moving `main` branch as the implementation dependency.

For each module proposed for LensPay, document:

- Exact spec and module path at the pinned commit.
- Which validator/predicate/helper is used.
- How the transaction invokes it.
- Which inputs/redeemers/datums/reference inputs it requires.
- What restrictions the ledger actually enforces.
- Which tests demonstrate valid and invalid spending.
- Known maturity/audit limitations.

Do not assume Smart Wallet, Settings or Linear Vesting can be composed into one UTxO. Model separate UTxOs/reference inputs when required by their designs. If the necessary primitive is incomplete, reduce scope or build a narrowly scoped original validator with tests; do not disguise an imitation as library composition.

### 8.4 Local devnet and tests

Use the generated devnet instructions. Run baseline tests before and after changes. Use test wallets and test assets only. Run the required generated build/test commands whenever the protocol is changed.

**Gate 8:** A clean protocol scaffold builds and tests; the team can explain the generated transaction flow; module status and exact source revisions are documented.

---

## 9. Select the Cardano asset and network safely

Do not assume a mainnet stablecoin has a testnet equivalent. Verify the exact asset ID, network, token decimals, provider and availability from authoritative sources.

For a local devnet demonstration, if no official testnet stablecoin is available, use a clearly labelled demo native asset minted only in the local environment. Do not describe it as USDC/USDCx or as redeemable.

Keep asset configuration in a registry/environment configuration with:

- network ID;
- policy ID;
- asset name in exact canonical encoding;
- decimals;
- ticker/display name;
- environment flag;
- source of verification;
- verification date.

Never rely on ticker alone. The wallet display and backend must refer to the same exact asset identity.

**Gate 9:** Tests prove that same ticker/different policy IDs are treated as different assets and that the wrong network/asset is rejected.

---

## 10. Implement CIP-30 wallet approval and transaction flow

Use the Cardano browser-wallet interface described by CIP-30. Read the current wallet API documentation and the exact wallet support matrix before coding.

Flow:

1. User chooses a supported browser wallet.
2. App requests wallet access.
3. App reads permitted address/UTxO/balance information needed for the operation.
4. API creates a payment proposal and exact transaction intent.
5. UI displays merchant, amount, asset, network, recipient, fees and policy result.
6. App constructs the transaction using the reviewed off-chain builder/SDK.
7. Wallet prompts user to sign the exact transaction.
8. App submits the signed transaction using the selected provider.
9. Worker monitors the transaction.
10. Backend verifies the transaction matches the payment request and updates status.

Wallet connection is not transaction authorization. A connected wallet does not mean the user agreed to a specific payment. Do not store wallet seed phrases or private signing keys.

Verify wallet address ownership with a fresh challenge when creating a durable account association. Protect against challenge replay.

**Gate 10:** User can connect/disconnect, reject a signature, approve a valid test transaction and see a transaction status obtained from the backend/chain provider.

---

## 11. Implement transaction monitoring and reconciliation

Use the selected Cardano provider/indexer and documented query mechanisms. Avoid a fragile in-memory-only listener as the only event source.

Persist:

- payment ID and request ID;
- transaction ID/hash;
- network;
- expected asset/amount/recipient;
- observed outputs/events;
- block/slot information where available;
- confirmation/finality status;
- observation timestamps;
- verification result and reason.

Worker requirements:

- bounded polling or subscription strategy;
- persistent cursor/checkpoint;
- idempotent event ingestion;
- duplicate detection;
- backfill/recovery after downtime;
- provider timeout/retry behaviour;
- reconciliation of submitted-but-unknown transactions.

If transaction submission times out, do not submit again blindly. First query persisted identifiers/provider and determine whether the transaction was accepted. A refund is a new transaction, not a reversal.

Define the Cardano confirmation policy used in the environment. Do not invent a universal confirmation count.

**Gate 11:** Simulate provider outage, worker restart, duplicate observation and submission timeout. No duplicate payment record or repeated payment submission should occur.

---

## 12. Build merchant, payer and receipt interfaces

### Payer

- Home and primary Scan action.
- Camera/QR/upload capture.
- Document processing state.
- Extracted invoice preview.
- Verified merchant/payment request details.
- Agent explanation/proposal.
- Policy result.
- Wallet authorization.
- Submitted/confirming/settled status.
- Receipt and history.

### Merchant demo portal

- Demo merchant configuration.
- Create invoice/payment request.
- Generate QR/deep link.
- Sign request using test merchant key.
- View request/payment status.
- See settlement transaction reference.

The merchant private signing key is server-side only in a local demo and must never be returned to the browser. Document that this is test-only; production merchant key custody requires a separate architecture.

### Visual system

Use the supplied design reference. Keep the payer experience mobile-first with warm neutral background, bold readable typography, lime primary CTA, clear financial data and deliberate 3D illustration. Do not sacrifice clarity of recipient/amount/network details to reduce visual density.

**Gate 12:** Every primary action works, every status has the right treatment, keyboard/focus states exist, and mobile/desktop layouts are checked.

---

## 13. Testing matrix

Implement tests in layers. Use the repository's actual scripts and tools; verify before assuming command names.

### Unit

- Amount conversion and asset identity.
- Payment state transition rules.
- Signature canonicalization/verification.
- Expiry and nonce replay.
- Policy rules and spending boundaries.
- Field normalization and mismatch detection.

### Integration

- PostgreSQL persistence/unique constraints.
- Queue idempotency/retry.
- Private file storage.
- Merchant key registry.
- OCR adapter contract.
- Cardano provider adapter.
- Payment ledger reconciliation.

### Cardano

- Valid payment transaction.
- Wrong asset/network/recipient/amount.
- Unauthorized spend/mandate breach.
- Missing required input/reference input.
- Boundary values and invalid redeemer/datums.
- Local devnet end-to-end flow.

### End-to-end

1. Merchant creates signed request.
2. Payer scans QR or captures invoice.
3. OCR extracts values.
4. Signed request is fetched and verified.
5. UI highlights OCR/request mismatches.
6. Agent creates proposal.
7. Policy allows user approval or denies.
8. Wallet is requested to sign.
9. Transaction is submitted.
10. Chain monitor verifies settlement.
11. Receipt is available.

### Adversarial

- QR points to unknown scheme/domain.
- Merchant signature altered.
- Merchant key revoked.
- Invoice text contains prompt injection.
- OCR extracts an incorrect amount.
- Wrong recipient or network.
- Expired/replayed request.
- Duplicate API request.
- Agent calls payment tool twice.
- User rejects wallet signature.
- RPC/indexer outage.
- Worker restarts mid-flow.
- Payment submitted but API response lost.

**Gate 13:** All critical tests pass in the target environment; skipped tests and reasons are documented.

---

## 14. Deployment and operational readiness

For the hackathon/demo, deploy only to an approved Cardano test environment and use non-production test assets. The app must visibly label the environment and test assets.

Deployment checklist:

- HTTPS for camera/wallet browser APIs.
- Environment-specific RPC/provider configuration.
- Secret manager for provider credentials and merchant keys.
- Private object storage and upload lifecycle.
- Database migration strategy and backup for demo data.
- Worker process and health checks.
- Structured logs and correlation IDs.
- Error tracking and operational alerts.
- Rate limits/quotas for upload and AI calls.
- `.env.example` with placeholders.
- CORS/CSRF/session settings appropriate to the auth model.
- Wallet network mismatch detection.
- Build and tests in CI.
- Public README with setup, architecture, tests, known limitations and demo instructions.

Do not enable real customer funds or unattended signing as a deployment shortcut.

**Gate 14:** A clean environment can be deployed from documented steps; health/readiness checks pass; payment flow is demonstrated on the intended test network; no secrets are in repository history.

---

## 15. Demo script

Keep the demonstration focused and honest (about 60–90 seconds):

1. Show a registered demo merchant creating a signed invoice request and QR.
2. Open LensPay on a phone-sized viewport.
3. Scan the QR or photograph the invoice.
4. Show extracted fields and distinguish them from verified signed request data.
5. Let the agent prepare a structured payment proposal.
6. Show the spending policy result and the exact details the user will authorize.
7. Approve with the test wallet.
8. Show transaction submission, independent confirmation and receipt.
9. Attempt a tampered/expired/over-limit request and show it blocked for the correct reason.
10. Briefly explain one genuine Cardano/ContractsLibrary developer experience finding.

Do not stage a fake successful transaction. Record actual testnet transaction IDs and provide a working explorer link where possible.

---

## 16. Release checklist

- [ ] MVP scope and architecture docs match implementation.
- [ ] Root and generated protocol agent instructions are reconciled.
- [ ] All tool versions and external commits are pinned.
- [ ] Supported network and exact test asset are verified and documented.
- [ ] OCR output cannot directly set payment recipient/amount authority.
- [ ] Merchant request signature, expiry and replay checks pass.
- [ ] Agent has no private signing material or unrestricted submit tool.
- [ ] Spending policy tests pass.
- [ ] Wallet signs only the reviewed transaction.
- [ ] Transaction status is verified independently.
- [ ] Duplicate and retry paths are idempotent.
- [ ] Worker restart/reconciliation test passes.
- [ ] Camera/QR/document states are tested on mobile.
- [ ] No dead buttons or fake success states.
- [ ] All automated test/build results are recorded accurately.
- [ ] Security limitations and non-audited status are stated.
- [ ] README, setup, demo and troubleshooting instructions are complete.

## 17. Troubleshooting discipline

When something fails:

1. Capture the exact command, environment, error and relevant logs (redact secrets).
2. Identify the failing boundary: browser, API, database, queue, vision provider, wallet, Cardano SDK, RPC/indexer or validator.
3. Reproduce with the smallest test case.
4. Check official docs and exact installed version.
5. Do not randomly upgrade several dependencies at once.
6. Add a regression test for the failure.
7. Update documentation if the setup or design changed.

Never bypass a signature, policy or validator check to make the demo pass.
