# LensPay — Aevum Testnet Invoice Payment Application

MIT licensed. Based on Aevum Starter Kit (MIT, PQA Labs).

## What LensPay Does

LensPay is a camera-first visual invoice payment application. A merchant creates a
signed invoice, generates a QR code, and the customer scans it with the LensPay app.
The app verifies the merchant's signature, checks spending policy, and the customer
authorizes a tUSD8 payment on Aevum Testnet. Settlement is verified on-chain and a
receipt is produced.

## The Problem

Paying an invoice from a photo or QR code today requires manually copying recipient
addresses, amounts, and network details — error-prone and vulnerable to address
substitution attacks. LensPay binds a merchant's cryptographic signature to every
invoice, so the customer pays exactly what the merchant requested, to exactly whom
the merchant intended.

## How Invoice Scanning Works

1. The merchant creates an invoice (reference, amount, expiry, tUSD8 token).
2. The merchant signs an EIP-712 typed invoice quote with their wallet.
3. The app generates a QR code containing the signed quote.
4. The customer scans the QR with LensPay's camera.
5. The app decodes the QR into a typed invoice quote and signature.

## How Merchant Verification Works

Every signed quote is verified on-chain against:
- The merchant's authorized signer address
- The EIP-712 domain (chain ID 44005, verifying contract)
- The invoice expiry timestamp
- Replay protection (each invoice ID pays once)

A QR code alone is never trusted — the signature is checked on-chain before
settlement.

## How the Agent Prepares Payment

The LensPay agent orchestrates typed operations:
1. Read the scanned invoice quote
2. Validate the quote schema
3. Verify the merchant signature
4. Confirm network (Aevum 44005) and token (tUSD8)
5. Check invoice expiry and replay status
6. Retrieve the user's spending policy
7. Evaluate payment eligibility
8. Present the payment proposal
9. Request wallet approval
10. Prepare and submit the on-chain transaction
11. Verify settlement and generate a receipt

The agent cannot override policy decisions, sign transactions, or access secrets.

## How Spending Restrictions Work

The policy engine enforces:
- Maximum transaction amount
- Allowed merchants
- Allowed tokens (tUSD8 only)
- Allowed networks (Aevum Testnet only)
- Invoice expiry
- Remaining payment budget
- Optional payer restriction

A failed policy prevents transaction preparation or signing.

## How tUSD8 Settles on Aevum

- Token: tUSD8 (`0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals)
- Network: Aevum Testnet (chain ID 44005)
- Gas token: tQDAY
- Payment flows directly from payer to merchant via ERC-20
- Settlement is verified by reading the transaction receipt on-chain

## How to Install and Run

```bash
# Clone
git clone <your-repo-url> lenspay-aevum
cd lenspay-aevum

# Install dependencies
make install

# Build and test contracts
cd contracts
forge build
forge test

# Start the web app
cd ../web
cp .env.example .env.local
# Edit .env.local with your contract address
pnpm dev
```

## How to Execute Tests

```bash
cd contracts
forge test -v
```

## How to Reproduce a Testnet Payment

1. Fund a test wallet with tQDAY and tUSD8 from the Aevum faucet
2. Deploy the contract: `forge script script/Deploy.s.sol --rpc-url https://rpc-test.qday.info --account aevum-deployer --broadcast --legacy`
3. Set `NEXT_PUBLIC_CHECKOUT_AEVUM` to the deployed address
4. Connect a wallet, create an invoice as merchant, sign it, generate QR
5. Scan the QR with the customer app, approve the payment
6. Verify the transaction on the Aevum explorer

## Deployment

- Chain ID: 44005
- Token: tUSD8 (`0x456569838f1d43009A91ebA4263147Afd7233483`)
- Explorer: https://explorer-test.qday.info

## Security

See `SECURITY.md` for security boundaries and limitations.

## License

MIT. Based on Aevum Starter Kit (MIT, PQA Labs). Third-party licenses in `NOTICE.md`.
