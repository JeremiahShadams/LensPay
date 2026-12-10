# LensPay — Aevum Makefile
# Based on Aevum Starter Kit Makefile (MIT, PQA Labs)

.PHONY: install build test test-fork check dev deploy-aevum deploy-fork fork anvil mint deal

# ── Install ────────────────────────────────────────────────────────────────

install:
	@echo "Installing Solidity libraries and JS packages..."
	cd contracts && forge install
	cd web && pnpm install

# ── Contracts ──────────────────────────────────────────────────────────────

build:
	@echo "Building contracts (Shanghai EVM)..."
	cd contracts && forge build

test:
	@echo "Running contract unit tests..."
	cd contracts && forge test -v

test-fork:
	@echo "Running contract tests against local fork of Aevum..."
	cd contracts && forge test --fork-url https://rpc-test.qday.info -v

check: build test
	@echo "Running web typecheck and build..."
	cd web && pnpm typecheck && pnpm build

# ── Local chains ───────────────────────────────────────────────────────────

anvil:
	@echo "Starting local anvil (Shanghai hardfork, chain 31337)..."
	anvil --hardfork shanghai

fork:
	@echo "Starting local fork of Aevum testnet (chain 440050)..."
	anvil --fork-url https://rpc-test.qday.info --hardfork shanghai --port 8555

# ── Deployment ─────────────────────────────────────────────────────────────

deploy-aevum:
	@echo "Deploying LensPayInvoiceCheckout to Aevum testnet..."
	cd contracts && forge script script/Deploy.s.sol --rpc-url https://rpc-test.qday.info --account aevum-deployer --broadcast --legacy

deploy-fork:
	@echo "Deploying to local fork of Aevum..."
	cd contracts && forge script script/Deploy.s.sol --rpc-url http://127.0.0.1:8555 --broadcast

# ── Local dev ──────────────────────────────────────────────────────────────

dev:
	@echo "Starting web app on http://localhost:3000..."
	cd web && pnpm dev

# ── Utilities ──────────────────────────────────────────────────────────────

mint:
	@echo "Minting MockUSD8 on local anvil..."
	cd contracts && forge script script/Mint.s.sol --rpc-url http://127.0.0.1:8545 --broadcast $(filter-out $@,$(MAKECMDGOALS))

deal:
	@echo "Dealing test tokens on local fork..."
	cd contracts && cast call 0x456569838f1d43009A91ebA4263147Afd7233483 "deal(address)" $(filter-out $@,$(MAKECMDGOALS)) --rpc-url http://127.0.0.1:8555

%:
	@:
