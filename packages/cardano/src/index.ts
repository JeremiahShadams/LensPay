/**
 * @lenspay/cardano
 * Cardano adapter boundary and implementation.
 *
 * Chain-specific transaction building, submission and chain queries live behind
 * a narrow ChainAdapter interface. eUTxO, asset-ID, wallet-signing and
 * confirmation semantics are not flattened into a lowest-common-denominator API.
 */

export interface ChainAdapter {
  getNetworkMetadata(): Promise<{ networkId: string; slot: number }>;
  submitTransaction(signedTxHex: string): Promise<{ txId: string }>;
  lookupTransaction(txId: string): Promise<{ included: boolean; confirmations: number }>;
}
