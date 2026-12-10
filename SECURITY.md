# LensPay — Security

## Security Boundaries

1. **No unrestricted wallet access.** The agent cannot access private keys, signing secrets, or arbitrary wallet operations.
2. **No autonomous signing.** The customer's wallet must explicitly approve every transaction.
3. **Deterministic policy enforcement.** Spending rules are evaluated on-chain, not by an AI model.
4. **No simulated settlement.** Payment is verified by reading the actual transaction receipt on-chain.
5. **No floating-point arithmetic.** All amounts use integer base units (tUSD8 has 6 decimals).
6. **No untrusted recipient addresses.** The merchant address comes from the verified signed quote, not from OCR or user input.

## Smart Contract Security

- **ReentrancyGuard** on all state-changing functions
- **CEI pattern**: Checks → Effects → Interactions
- **SafeERC20** for all token transfers
- **EIP-712 domain separation** prevents cross-chain and cross-contract replay
- **Invoice ID uniqueness** prevents duplicate payments
- **Expiry enforcement** prevents stale invoices from being paid

## Known Limitations

- This is a hackathon MVP, not production software
- No formal audit has been performed
- Testnet only (Aevum chain ID 44005)
- Single authorized merchant by default
- No ERC-4337 account abstraction
- No gasless relayer by default (can be added via starter-kit relayer)

## Reporting

Security concerns should be reported through the repository issues.

## License

MIT. No security guarantees are implied or provided.
