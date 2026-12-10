# LensPay Engineering Kit

A reusable, agent-ready engineering pack for **LensPay**: a camera-first, visual agentic stablecoin payment platform.

**Product promise:** *See it. Understand it. Pay it.* Users scan a merchant QR code or photograph an invoice; LensPay extracts the request, verifies trusted payment instructions, prepares a policy-checked payment, obtains the required authorization, executes through a supported blockchain adapter, and verifies settlement.

## What's included

```text
lenspay-engineering-kit/
├── AGENTS.md
├── BUILD_GUIDE.md
├── README.md
├── assets/
│   └── mobile-fintech-design-reference.webp
├── docs/
│   ├── PRODUCT_SPEC.md
│   ├── ARCHITECTURE.md
│   ├── PAYMENT_AND_DATA_CONTRACTS.md
│   └── SOURCE_REGISTER.md
└── skills/
    ├── lenspay-product-and-ux/SKILL.md
    ├── lenspay-integrated-architecture/SKILL.md
    ├── lenspay-computer-vision/SKILL.md
    ├── lenspay-agent-orchestration/SKILL.md
    ├── lenspay-stablecoin-and-cardano/SKILL.md
    ├── lenspay-security-and-reliability/SKILL.md
    ├── lenspay-testing-and-documentation/SKILL.md
    └── continuous-micro-commit-and-push/SKILL.md
```

## How to use it

1. Extract this folder into the root of your LensPay repository, or copy its contents into an existing repository.
2. Read `AGENTS.md` first. It is the root operating contract for coding agents.
3. Follow `BUILD_GUIDE.md` in order. Do not skip its architecture and threat-model gates.
4. Before a task, invoke the relevant skill from `skills/`. The skills are portable Markdown instructions with YAML frontmatter.
5. Keep `docs/` current as the implementation changes.
6. Load `skills/continuous-micro-commit-and-push/SKILL.md` whenever repository content changes; it defines granular commit, staging, push and recovery rules.

### Install the skills for a coding agent

Keep `skills/` as the canonical, version-controlled source. Then copy the eight skill directories into the skill-discovery location supported by your agent.

**Codex-style repository skills (where supported):**

```powershell
New-Item -ItemType Directory -Force .agents/skills | Out-Null
Copy-Item -Recurse -Force .\skills\* .\.agents\skills\
```

**Claude Code-style repository skills (where supported):**

```powershell
New-Item -ItemType Directory -Force .claude/skills | Out-Null
Copy-Item -Recurse -Force .\skills\* .\.claude\skills\
```

Check the current documentation for your specific coding agent before choosing its discovery path. Do not keep two divergent copies: edit the canonical `skills/` version and recopy it when needed.

## Scope and safety decisions already made

- The MVP is **invoice/QR-to-payment**, not a general-purpose autonomous shopping platform.
- Vision/OCR output is untrusted evidence, not payment authority.
- A payment recipient must come from a trusted, authenticated payment request; never infer or invent an address from an image.
- The MVP uses a user-approved wallet signing flow. Autonomous execution is a later milestone requiring a separately reviewed, enforceable mandate and restricted signer.
- The initial chain target is Cardano. Other chains are future adapters, not hackathon scope.
- The root application architecture is a modular monolith with a separate durable worker process. Do not start with a microservice fleet.
- Testnet/local assets only during development. No real customer funds, production custody or claims of audit/security certification.
- Cardano tooling and library status can change. Pin versions/commits and verify official documentation at implementation time.

## Current reference material

See [`docs/SOURCE_REGISTER.md`](docs/SOURCE_REGISTER.md) for official documentation and current verification notes. The design image in `assets/` is the user-provided visual reference; use it for direction, not as an asset to copy wholesale.

## Important

This kit is an engineering specification and build system, not a completed payment application. It does not contain deployed contracts, production credentials, audited code, or verified payment integrations. Every implementation claim must be supported by executed tests and deployment evidence.


## Continuous Git workflow

LensPay uses a granular micro-commit workflow. Commit each independently complete, coherent change with a Conventional Commit message and promptly push it to the already-configured authorized upstream when branch policy allows. Inspect and stage only the intended files/hunks. Do not force-push, publish secrets, overwrite other contributors' work or claim a push succeeded without verification. If no upstream is configured or a push is blocked, preserve the local commit and report that it remains unpushed. See `skills/continuous-micro-commit-and-push/SKILL.md`.
