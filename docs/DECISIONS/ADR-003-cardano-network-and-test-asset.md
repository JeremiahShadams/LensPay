# ADR-003: Cardano network and test asset strategy

## Context

LensPay targets Cardano for the MVP. A stablecoin asset identity must be verified on the exact network used. USDCx was announced on Cardano mainnet, but that does not establish Preprod or local devnet availability, policy IDs, or test-token suitability.

## Options

1. **Official testnet stablecoin** (e.g., USDCx on Preprod) — if available with a verified policy ID.
2. **Locally minted demo native asset** on Cardano local devnet — clearly labelled as test-only, not redeemable, not described as USDC/USDCx.
3. **Mainnet asset** — excluded for MVP; no production customer funds.

## Decision

Adopt option 2 for local development/demo: a clearly labelled demo native asset minted only in the local Cardano devnet environment. Asset configuration is stored in validated config (network ID, policy ID, asset name in canonical encoding, decimals, ticker/display name, environment flag, source of verification, verification date). The exact asset/network is verified from authoritative sources before configuration. Ticker alone is never used to identify an asset.

If an official testnet stablecoin becomes available with a verifiable policy ID, this decision is revisited and the asset registry is updated.

## Trade-offs

- (+) No dependency on third-party testnet token availability or issuer approvals.
- (+) Safe for demos; cannot be confused with real funds.
- (-) Not a real stablecoin; must be visibly labelled as test/demo only.
- (-) Local devnet behavior may differ from Preprod/mainnet (fees, slot times, provider APIs).

## Consequences

- Same ticker / different policy ID is treated as a different asset (Gate 9).
- Wrong network/asset is rejected by policy and adapter.
- The app visibly labels the environment and test assets.
- `CARDANO_ASSET_*` values remain blank in `.env.example` until the exact test asset is verified.
