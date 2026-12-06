# Source Register and Verification Notes

This register lists official technical sources consulted while preparing the kit. Recheck them whenever implementation begins; APIs, versions, asset availability and repository status can change.

| Area | Source | Use |
|---|---|---|
| Cardano project scaffolding | https://github.com/input-output-hk/cardano-init | CLI, supported tool combinations, generated repository, `doctor`, `just build` and `just test` |
| cardano-init user docs | https://input-output-hk.github.io/cardano-init/ | Current command and workflow documentation |
| ContractsLibrary | https://github.com/input-output-hk/contracts-library | Contract specs, on-chain predicates, off-chain builders, release status and composition rules |
| Cardano contract catalogue | https://developers.cardano.org/contracts/ | Discover available Cardano contract examples and linked implementation resources |
| CIP-30 wallet connection | https://developers.cardano.org/docs/developers/curriculum/dapps/connect-a-wallet/ | Browser wallet API; user wallet remains in control and signs approved actions |
| Aiken setup | https://aiken-lang.org/fundamentals/getting-started | Aiken project, build and tests |
| Aiken tooling | https://developers.cardano.org/docs/developers/curriculum/smart-contracts/choose-a-language/ | `aikup` and official language/tooling guidance |
| MeshJS | https://meshjs.dev/ | TypeScript Cardano transaction and wallet integration resources |
| Next.js App Router | https://nextjs.org/docs/app | Frontend framework and project conventions |
| Next.js installation | https://nextjs.org/docs/app/getting-started/installation | Supported setup command and Node minimum |
| PostgreSQL + Prisma | https://www.prisma.io/docs/guides/v7/frameworks/nextjs | One official ORM integration reference; select and pin one ORM before implementation |
| USDCx on Cardano | https://cardano.org/news/2026-02-27-usdcx-goes-live-on-mainnet/ | Mainnet launch context; does not prove a matching testnet asset exists |
| JSON Canonicalization Scheme | https://www.rfc-editor.org/rfc/rfc8785 | Canonical JSON for signed request payloads |
| Web accessibility | https://www.w3.org/WAI/ | Accessibility guidance |
| OWASP Application Security Verification Standard | https://owasp.org/www-project-application-security-verification-standard/ | Security verification baseline |

## Verification notes at kit creation

- `cardano-init` upstream documents a generated Aiken + MeshJS + Yaci workflow, a `doctor` command and `just build` / `just test`. Confirm the installed CLI's `help` and `list` output rather than assuming registry entries never change.
- `ContractsLibrary` describes a layered consumption model: use a complete contract, compose validation functions/helpers, or fork modules. Its repository README says packages are pre-release/not yet published to a registry; consume a pinned repository revision and inspect the exact spec/source. Do not assume a module is audited or production-ready.
- Cardano's developer portal documents CIP-30 as the browser wallet interface. The dApp requests access and wallet operations; wallet keys remain on the user's device and the wallet prompts approval.
- USDCx was announced on Cardano mainnet in February 2026. This does not establish Preprod token availability, test token policy IDs, or suitability for a particular hackathon. Verify the exact asset/network with authoritative sources before configuring it.
- Next.js official documentation currently documents App Router installation and its supported system requirements. Pin exact dependency versions in the generated lockfile.
- Some official catalogue and repository status pages may present different maturity signals. The implementation's source code, specs, tests, release notes and audit evidence take precedence over marketing descriptions.

No production token address, RPC credential, signing key, contract deployment, audit or live payment has been supplied by this kit.
