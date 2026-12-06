---
name: lenspay-security-and-reliability
description: Threat-model and implement LensPay identity, privacy, merchant verification, wallet/signing boundaries, policy enforcement, idempotency, recovery and operational reliability. Use for security-sensitive or money-moving changes.
---

# LensPay Security and Reliability Skill

## Mission

Protect user images, identities, payment requests, wallet authority and settlement records. Design for hostile input, partial failure and repeated delivery.

## Activate when

- Handling authentication, merchant keys, wallet signatures or secrets.
- Accepting image/QR/document input.
- Adding an agent tool or financial action.
- Changing spending limits, authorization or validators.
- Implementing retries, queue consumers, payment state or transaction monitoring.
- Preparing a testnet/public demo or production deployment.

## Threat model

At minimum consider:

- Fake/tampered QR codes and invoices.
- Merchant impersonation, compromised or revoked merchant keys.
- Replayed request IDs/nonces or duplicate payments.
- OCR/model hallucinations and conflicting invoice fields.
- Prompt injection embedded in documents.
- Unsupported or malicious token/network configuration.
- Wallet spoofing, signature replay and transaction substitution.
- Excessive agent tool permissions.
- Secret/private-key exposure.
- RPC/provider outage or inconsistent responses.
- Worker restart, delayed/out-of-order/duplicate events.
- File upload attacks, malware, oversized files and data leakage.
- Database inconsistency after successful chain submission.
- Denial of service and abuse of vision/model providers.

## Required controls

### Identity and access

- Authenticate users and authorize every owned resource server-side.
- Use a fresh, random, single-use challenge for wallet ownership proof.
- Bind sessions to verified wallet/account identity.
- Apply least privilege and explicit scopes.

### Merchant and payment requests

- Register merchant public keys through a controlled process.
- Support key IDs, status, validity windows, rotation and revocation.
- Canonicalize the exact signed fields.
- Verify signatures server-side.
- Enforce expiry, nonce uniqueness and replay prevention transactionally.
- Never trust the recipient extracted from a photo.

### Agent and financial authority

- LLM never receives seed phrases, private keys or signing secrets.
- Tool access is narrow, typed, permission-checked and audited.
- Agent cannot self-approve or override the policy service.
- Recheck policy, expiry, asset, network and request identity immediately before signing/submission.
- MVP uses user wallet signing; autonomous signer is a separate design and release gate.

### Data and files

- Restrict upload MIME types, actual file signatures, size and processing resource use.
- Keep image storage private and time-limited according to documented retention.
- Avoid storing unnecessary EXIF/location metadata.
- Do not put raw invoices or personal data on-chain.
- Encrypt data in transit and protect sensitive stored data as appropriate.

### Financial reliability

- Use idempotency keys and database uniqueness constraints.
- Use durable jobs/events; assume at-least-once delivery.
- Retry only idempotent operations or operations with safe deduplication.
- Persist transaction intent before external submission.
- On uncertain submit result, query chain/provider and reconcile before resubmitting.
- Separate submit, confirm and settle states.
- Record all sensitive authorization and payment events.

## Operational resilience

Define timeouts, bounded retries with backoff/jitter, dead-letter or manual-review handling, worker recovery, health/readiness checks, structured logs and alerts for payment state stuck beyond defined thresholds. Avoid logging full invoices, access tokens, private keys or sensitive model context.

## Required deliverables

- Threat model and risk register.
- Access-control matrix.
- Secret/environment inventory.
- Payment authorization sequence.
- Idempotency/replay strategy.
- Data-retention policy.
- Incident/recovery notes.
- Security test cases.

## Quality gate

Before changing a money-moving path, enumerate attacker-controlled inputs, the trusted identity behind each field, the authorization decision, duplicate/retry behaviour and recovery after partial failure. If those are unclear, do not enable autonomous execution.
