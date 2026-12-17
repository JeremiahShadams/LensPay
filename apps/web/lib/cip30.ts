/**
 * @lenspay/web
 * CIP-30 Cardano wallet client for the browser.
 *
 * Wraps the `window.cardano` object provided by Cardano wallet extensions
 * (Eternl, Nami, Flint, Lace, etc.). All key material remains in the user's
 * wallet; LensPay never sees private keys, seed phrases, or signing secrets.
 *
 * CIP-30 specification: https://developers.cardano.org/docs/developers/curriculum/dapps/connect-a-wallet/
 */

export interface CIP30Wallet {
  /** Enable the wallet and request user permission. Returns array of addresses. */
  enable(): Promise<string[]>;
  /** Get the network ID (e.g. 'testnet', 'mainnet'). */
  getNetworkId(): Promise<string>;
  /** Get the UTxOs for the given addresses. */
  getUtxos(addresses: string[]): Promise<CIP30UTxO[]>;
  /** Sign a transaction and return the signed transaction CBOR. */
  signTx(tx: string, partialSign?: boolean): Promise<{ signedTx: string }>;
  /** Submit a signed transaction. Returns the transaction ID. */
  submitTx(tx: string): Promise<string>;
}

export interface CIP30UTxO {
  txHash: string;
  outputIndex: number;
  amount: Array<{ unit: string; quantity: string }>;
  address: string;
  datumHash?: string;
  inlineDatum?: string;
  referenceScriptHash?: string;
}

export interface CIP30SignTxOptions {
  /** The unsigned transaction CBOR hex. */
  tx: string;
  /** Whether to request a partial signature (for multi-party transactions). */
  partialSign?: boolean;
}

/** The `window.cardano` object injected by Cardano wallet extensions. */
declare global {
  interface Window {
    cardano?: CIP30Wallet;
  }
}

/** Check whether a CIP-30 wallet is available in the browser. */
export function isCIP30WalletAvailable(): boolean {
  return typeof window !== 'undefined' && !!window.cardano;
}

/** Get the injected CIP-30 wallet object. Throws if no wallet is available. */
export function getCIP30Wallet(): CIP30Wallet {
  if (!isCIP30WalletAvailable()) {
    throw new Error(
      'No Cardano wallet found. Install a CIP-30 compatible wallet (e.g. Eternl, Nami, Flint, Lace).',
    );
  }
  return window.cardano!;
}

/** Connect to the wallet and return the first available address. */
export async function connectWallet(): Promise<{
  address: string;
  networkId: string;
}> {
  const wallet = getCIP30Wallet();
  const addresses = await wallet.enable();
  if (!addresses || addresses.length === 0) {
    throw new Error('No addresses returned by wallet.');
  }
  const networkId = await wallet.getNetworkId();
  return { address: addresses[0], networkId };
}

/** Get UTxOs for a set of addresses. */
export async function getWalletUtxos(
  addresses: string[],
): Promise<CIP30UTxO[]> {
  const wallet = getCIP30Wallet();
  return wallet.getUtxos(addresses);
}

/** Sign a transaction with the wallet. */
export async function signTransaction(
  txCbor: string,
): Promise<string> {
  const wallet = getCIP30Wallet();
  const result = await wallet.signTx(txCbor);
  return result.signedTx;
}

/** Submit a signed transaction through the wallet. */
export async function submitTransaction(
  signedTxCbor: string,
): Promise<string> {
  const wallet = getCIP30Wallet();
  return wallet.submitTx(signedTxCbor);
}
