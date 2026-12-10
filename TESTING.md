# LensPay — Testing

## Smart Contract Tests

Run with Foundry:

```bash
cd contracts
forge test -v
```

### Covered Cases

| Test | Description |
|------|-------------|
| `test_constructor_sets_token_and_owner` | Constructor initializes token and owner correctly |
| `test_constructor_rejects_zero_token` | Zero address token rejected |
| `test_constructor_rejects_zero_owner` | Zero address owner rejected |
| `test_owner_can_authorize_signer` | Owner can authorize a merchant signer |
| `test_non_owner_cannot_authorize_signer` | Non-owner cannot authorize signers |
| `test_owner_can_revoke_signer` | Owner can revoke a signer |
| `test_register_valid_quote` | Valid merchant-signed quote is registered |
| `test_register_quote_rejects_unauthorized_signer` | Unauthorized signer rejected |
| `test_register_quote_rejects_zero_amount` | Zero amount rejected at registration |
| `test_register_quote_rejects_duplicate_invoice_id` | Same invoice ID cannot be registered twice |
| `test_register_quote_rejects_invalid_signature` | Invalid EIP-712 signature rejected |
| `test_valid_payment` | Valid invoice pays successfully |
| `test_payment_rejects_invalid_quote` | Unregistered invoice ID rejected |
| `test_payment_rejects_duplicate_invoice` | Already-paid invoice cannot be paid again |
| `test_payment_rejects_expired_invoice` | Expired invoice rejected |
| `test_payment_rejects_modified_amount` | Modified amount rejected |
| `test_payment_rejects_wrong_payer` | Wrong payer rejected when payer is restricted |
| `test_payment_rejects_invalid_signature_on_pay` | Invalid signature on pay rejected |
| `test_payment_of_returns_settled_data` | Payment record returns correct data |
| `test_quote_of_returns_registered_data` | Quote record returns correct data |

## QR Tests (Frontend)

| Test | Description |
|------|-------------|
| Valid signed quote | QR decodes into valid invoice quote + signature |
| Invalid quote | Malformed QR payload rejected |
| Malformed QR | Non-QR image rejected |
| Unsupported version | Unknown quote version rejected |
| Oversized payload | QR too large rejected |
| Expired invoice | Expired quote blocked |

## Policy Tests

| Test | Description |
|------|-------------|
| Payment within limit | In-limit payment allowed |
| Amount above limit | Over-limit payment denied |
| Unsupported merchant | Non-whitelisted merchant denied |
| Wrong asset | Non-tUSD8 token denied |
| Wrong network | Non-Aevum network denied |
| Expired mandate | Expired spending mandate denied |
| Exhausted budget | Over-budget payment denied |

## Frontend / Payment Integration Tests

| Test | Description |
|------|-------------|
| Wallet disconnected | Action blocked without wallet |
| Wrong network | Non-Aevum network rejected |
| Insufficient tUSD8 | Payment blocked without enough tUSD8 |
| Insufficient tQDAY for gas | Transaction fails without gas token |
| Insufficient allowance | ERC-20 approval required |
| User rejects wallet signature | Payment cancelled |
| Approval fails | Error shown to user |
| Payment fails | Failure state shown |
| Duplicate submission | Replay protection triggers |
| Transaction remains pending | Pending state shown until confirmed |
| Successful settlement | Receipt generated with tx hash |

## Running All Tests

```bash
# Contracts
cd contracts && forge test -v

# Frontend
cd web && pnpm test
```
