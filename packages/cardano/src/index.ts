/**
 * @lenspay/cardano
 * Cardano adapter boundary and implementation.
 *
 * Chain-specific transaction building, submission and chain queries live behind
 * a narrow ChainAdapter interface. eUTxO, asset-ID, wallet-signing and
 * confirmation semantics are not flattened into a lowest-common-denominator API.
 *
 * This implementation uses HTTP calls to a Cardano provider (e.g. Yaci,
 * Ogmios, or cardano-node REST) for chain queries. Transaction submission is
 * performed by the user's CIP-30 wallet in the browser; the adapter does not
 * hold signing keys.
 */

import { core } from '@meshsdk/core';

const CborWriter: any = core.CborWriter;
const Address: any = core.Address;

/**
 * Cardano network configuration. Values must be verified from authoritative
 * sources before use. Never identify an asset by ticker alone.
 */
export interface CardanoNetworkConfig {
  id: string;
  name: string;
  explorerBaseUrl?: string;
  networkMagic: number;
  providerUrl: string;
  providerApiKey?: string;
  testnet?: boolean;
}

/** Canonical Cardano asset identity: network + policy ID + asset name hex. */
export interface CardanoAsset {
  network: string;
  policyId: string;
  assetNameHex: string;
  decimals: number;
  ticker: string;
  displayName: string;
  sourceOfVerification: string;
  verificationDate: string;
}

/** Result of getting network metadata from the Cardano provider. */
export interface NetworkMetadata {
  networkId: string;
  networkMagic: number;
  slot: number;
}

/** Result of looking up a transaction on the chain. */
export interface TransactionLookupResult {
  txId: string;
  included: boolean;
  confirmations: number;
  blockSlot?: string;
  blockHeight?: number;
}

/** Result of submitting a transaction through the wallet. */
export interface WalletSubmissionResult {
  txId: string;
}

/**
 * ChainAdapter interface for Cardano operations.
 *
 * The adapter is Cardano-specific. It does not attempt to provide a
 * lowest-common-denominator interface that would work across chains.
 */
export interface ChainAdapter {
  getNetworkMetadata(): Promise<NetworkMetadata>;
  lookupTransaction(txId: string): Promise<TransactionLookupResult>;
}

/**
 * Configuration for the Cardano ChainAdapter.
 */
export interface ChainAdapterConfig {
  network: CardanoNetworkConfig;
  asset: CardanoAsset;
}

/**
 * A UTxO available for spending.
 */
export interface UTxO {
  txHash: string;
  txIndex: number;
  amount: Array<{ unit: string; quantity: string }>;
  address: string; // bech32 address
}

/** Parameters for building an unsigned payment transaction. */
export interface BuildTransactionParams {
  /** The payer's address (bech32). Used as change address. */
  changeAddress: string;
  /** UTxOs available at the payer's address. */
  utxos: UTxO[];
  /** Recipient address (bech32). */
  recipient: string;
  /** Amount to send, in base units (integer string). */
  amountBaseUnits: string;
  /** Asset identity. */
  asset: CardanoAsset;
  /** Network configuration. */
  network: CardanoNetworkConfig;
  /** Transaction validity slot (TTL). */
  ttl: number;
  /** Optional native asset amount to also send (for multi-asset). */
  tokenAmount?: string;
}

/** Result of building an unsigned transaction. */
export interface UnsignedTransaction {
  /** CBOR-encoded unsigned transaction (hex). */
  cbor: string;
  /** Estimated fee in lovelace. */
  fee: string;
  /** Total input value in lovelace. */
  totalInput: string;
  /** Total output value in lovelace. */
  totalOutput: string;
  /** Change value in lovelace. */
  change: string;
}

/**
 * Creates a Cardano ChainAdapter backed by a provider HTTP endpoint.
 *
 * The adapter queries the provider for network metadata and transaction
 * status. It does not submit transactions — that is done by the user's
 * CIP-30 wallet.
 */
export function createCardanoAdapter(
  config: ChainAdapterConfig,
): ChainAdapter {
  const { network, asset } = config;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (network.providerApiKey) {
    headers['Authorization'] = `Bearer ${network.providerApiKey}`;
  }

  async function fetchProvider(path: string): Promise<unknown> {
    const url = `${network.providerUrl}${path}`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(
        `Cardano provider request failed: ${url} (${res.status})`,
      );
    }
    return res.json();
  }

  async function getNetworkMetadata(): Promise<NetworkMetadata> {
    try {
      const data: any = await fetchProvider('/network');
      return {
        networkId: data.networkId ?? network.name,
        networkMagic: data.networkMagic ?? network.networkMagic,
        slot: data.slot ?? 0,
      };
    } catch {
      return {
        networkId: network.name,
        networkMagic: network.networkMagic,
        slot: 0,
      };
    }
  }

  async function lookupTransaction(
    txId: string,
  ): Promise<TransactionLookupResult> {
    try {
      const data: any = await fetchProvider(`/tx/${txId}`);
      return {
        txId,
        included: data.included ?? data.status === 'success',
        confirmations: data.confirmations ?? 0,
        blockSlot: data.blockSlot,
        blockHeight: data.blockHeight,
      };
    } catch {
      return {
        txId,
        included: false,
        confirmations: 0,
      };
    }
  }

  return { getNetworkMetadata, lookupTransaction };
}

/**
 * Cardano asset identity helper: returns the canonical asset identifier
 * as network + policy ID + asset name hex. Never uses ticker for identity.
 */
export function cardanoAssetId(asset: CardanoAsset): string {
  return `${asset.network}.${asset.policyId}.${asset.assetNameHex}`;
}

/**
 * Validates that a Cardano asset matches the configured asset identity.
 * Throws if the asset does not match.
 */
export function assertCardanoAsset(
  asset: { policyId: string; assetNameHex: string },
  expected: CardanoAsset,
): void {
  if (asset.policyId !== expected.policyId) {
    throw new Error(
      `Asset policy ID mismatch: expected ${expected.policyId}, got ${asset.policyId}`,
    );
  }
  if (asset.assetNameHex !== expected.assetNameHex) {
    throw new Error(
      `Asset name hex mismatch: expected ${expected.assetNameHex}, got ${asset.assetNameHex}`,
    );
  }
}

/**
 * Calculate minimum ADA required for a transaction output.
 *
 * Cardano requires each output to contain a minimum amount of ADA (lovelace)
 * proportional to the output size. This prevents dust attacks.
 */
export function calculateMinAda(
  outputSize: number,
  coinsPerUtxoByte: number,
): bigint {
  return BigInt(coinsPerUtxoByte * outputSize) + BigInt(1000000);
}

/**
 * Calculate transaction fee using the Cardano linear fee formula.
 *
 * fee = minFeeA + minFeeB * txSizeBytes
 */
export function calculateFee(
  txSizeBytes: number,
  minFeeA: number,
  minFeeB: number,
): bigint {
  return BigInt(minFeeA) + BigInt(Math.round(minFeeB * txSizeBytes));
}

/**
 * Convert a hex string to a byte array.
 */
function hexToBytes(hex: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < hex.length; i += 2) {
    bytes.push(parseInt(hex.substr(i, 2), 16));
  }
  return bytes;
}

/**
 * Decode a bech32 address to raw bytes.
 *
 * Uses Mesh SDK's Address.fromBech32() which validates the bech32 checksum.
 * Throws if the address is not a valid Cardano bech32 address.
 */
function bech32ToBytes(address: string): number[] {
  const addr = Address.fromBech32(address);
  const bytes = addr.toBytes();
  return Array.from(bytes, (b: number) => b) as number[];
}

/**
 * Serialize a Value (lovelace + optional native assets) as CBOR.
 *
 * Value CBOR format:
 * - Pure ADA: encode as a plain integer (coin)
 * - Multi-asset: encode as a map { 1: coin, 2: { policy_id: { asset_name: amount } } }
 */
function writeValue(
  writer: any,
  amountBaseUnits: string,
  asset?: {
    policyId: string;
    assetNameHex: string;
    amount: string;
  },
): void {
  const coin = BigInt(amountBaseUnits);

  if (!asset) {
    writer.writeBigInteger(coin);
    return;
  }

  writer.writeStartMap(1);
  writer.writeInt(1);
  writer.writeBigInteger(coin);
  writer.writeInt(2);
  writer.writeStartMap(1);
  writer.writeStartMap(1);
  writer.writeByteString(Buffer.from(hexToBytes(asset.policyId)));
  writer.writeStartMap(1);
  writer.writeByteString(Buffer.from(hexToBytes(asset.assetNameHex)));
  writer.writeBigInteger(BigInt(asset.amount));
  writer.writeEndMap();
  writer.writeEndMap();
  writer.writeEndMap();
  writer.writeEndMap();
}

/**
 * Build an unsigned Cardano transaction CBOR.
 *
 * The transaction pays `amountBaseUnits` of the configured asset from the
 * payer's UTxOs to the recipient. Change (if any) goes back to
 * `changeAddress`.
 *
 * The resulting CBOR is intended to be passed to a CIP-30 wallet's
 * `signTx()` method for user approval and signing.
 */
export function buildUnsignedTransaction(
  params: BuildTransactionParams,
): UnsignedTransaction {
  const {
    changeAddress,
    utxos,
    recipient,
    amountBaseUnits,
    asset,
    network,
    ttl,
    tokenAmount,
  } = params;

  // Validate network
  if (
    network.id !== 'cardano:preprod' &&
    network.id !== 'cardano:mainnet' &&
    network.id !== 'cardano:local-devnet'
  ) {
    throw new Error(`Unsupported network: ${network.id}`);
  }

  // Protocol parameters (Preprod typical values)
  const coinsPerUtxoByte = 4310;
  const minFeeA = 4310;
  const minFeeB = 0.000043734;

  // Parse amount
  const amount = BigInt(amountBaseUnits);
  if (amount <= BigInt(0)) {
    throw new Error('Amount must be greater than zero');
  }

  // Token amount (if sending a native asset)
  const tokenAmt = tokenAmount ? BigInt(tokenAmount) : BigInt(0);

  // Decode addresses to raw bytes
  let changeAddressBytes: number[];
  let recipientBytes: number[];
  try {
    changeAddressBytes = Address.fromBech32(changeAddress).toBytes();
    recipientBytes = Address.fromBech32(recipient).toBytes();
  } catch (err) {
    throw new Error(
      `Invalid address format: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  // Select UTxOs greedily (largest lovelace first)
  const sortedUtxos = [...utxos].sort((a, b) => {
    const aLovelace = BigInt(
      a.amount.find((x) => x.unit === 'lovelace')?.quantity ?? '0',
    );
    const bLovelace = BigInt(
      b.amount.find((x) => x.unit === 'lovelace')?.quantity ?? '0',
    );
    return bLovelace > aLovelace ? 1 : bLovelace < aLovelace ? -1 : 0;
  });

  let selectedUtxos: UTxO[] = [];
  let totalInputLovelace = BigInt(0);
  let totalInputToken = BigInt(0);

  for (const utxo of sortedUtxos) {
    selectedUtxos.push(utxo);
    const lovelace = utxo.amount.find((x) => x.unit === 'lovelace');
    if (lovelace) {
      totalInputLovelace += BigInt(lovelace.quantity);
    }
    if (tokenAmount) {
      const tokenUnit = `${asset.policyId}.${asset.assetNameHex}`;
      const token = utxo.amount.find((x) => x.unit === tokenUnit);
      if (token) {
        totalInputToken += BigInt(token.quantity);
      }
    }
    // Check if we have enough
    const hasEnoughLovelace =
      totalInputLovelace >= amount + BigInt(1000000); // +1 ADA buffer for fee
    const hasEnoughToken = !tokenAmount || totalInputToken >= tokenAmt;
    if (hasEnoughLovelace && hasEnoughToken) {
      break;
    }
  }

  if (totalInputLovelace < amount + BigInt(1000000)) {
    throw new Error(
      `Insufficient lovelace balance: have ${totalInputLovelace}, need at least ${amount + BigInt(1000000)}`,
    );
  }
  if (tokenAmount && totalInputToken < tokenAmt) {
    throw new Error(
      `Insufficient token balance: have ${totalInputToken}, need ${tokenAmt}`,
    );
  }

  // Calculate min ADA for recipient output
  const recipientOutputSize = 80;
  const minAdaForOutput = calculateMinAda(recipientOutputSize, coinsPerUtxoByte);

  // Recipient lovelace
  const recipientLovelace = tokenAmount ? minAdaForOutput : amount;

  // Estimate transaction size for fee calculation
  const estimatedTxSize =
    selectedUtxos.length * 180 +
    (tokenAmount ? 2 : 1) * 60 +
    200;
  const estimatedFee = calculateFee(estimatedTxSize, minFeeA, minFeeB);

  // Calculate change
  let changeLovelace = totalInputLovelace - recipientLovelace - estimatedFee;

  if (changeLovelace < BigInt(0)) {
    throw new Error(
      `Insufficient funds: need ${recipientLovelace + estimatedFee}, have ${totalInputLovelace}`,
    );
  }

  // Build the transaction CBOR
  const writer = new CborWriter();

  // Transaction = { body, witness_set, is_valid }
  writer.writeStartMap(3);

  // Body
  writer.writeTextString('body');
  writer.writeStartMap(11);

  // 0: inputs
  writer.writeInt(0);
  writer.writeStartArray(selectedUtxos.length);
  for (const utxo of selectedUtxos) {
    writer.writeStartArray(2);
    writer.writeByteString(Buffer.from(hexToBytes(utxo.txHash)));
    writer.writeInt(utxo.txIndex);
  }
  writer.writeEndArray();

  // 1: outputs
  writer.writeInt(1);
  const outputCount = changeLovelace > BigInt(0) ? 2 : 1;
  writer.writeStartArray(outputCount);

  // Output 1: Recipient
  writer.writeStartArray(2);
  writer.writeByteString(Buffer.from(recipientBytes));
  writeValue(
    writer,
    recipientLovelace.toString(),
    tokenAmount
      ? {
          policyId: asset.policyId,
          assetNameHex: asset.assetNameHex,
          amount: tokenAmount.toString(),
        }
      : undefined,
  );
  writer.writeEndArray();

  // Output 2: Change (if any)
  if (changeLovelace > BigInt(0)) {
    writer.writeStartArray(2);
    writer.writeByteString(Buffer.from(changeAddressBytes));
    writeValue(writer, changeLovelace.toString());
    writer.writeEndArray();
  }

  writer.writeEndArray();

  // 2: fee
  writer.writeInt(2);
  writer.writeBigInteger(estimatedFee);

  // 3: ttl
  writer.writeInt(3);
  writer.writeBigInteger(BigInt(ttl));

  // 4-10: null fields (certificates, withdrawals, aux_data_hash, validity_start_interval,
  //        script_data_hash, collateral, required_signers)
  for (let i = 4; i <= 10; i++) {
    writer.writeInt(i);
    writer.writeNull();
  }

  writer.writeEndMap();

  // Witness set (empty — populated by wallet)
  writer.writeTextString('witness_set');
  writer.writeStartMap(0);
  writer.writeEndMap();

  // Is valid
  writer.writeTextString('is_valid');
  writer.writeBoolean(true);

  writer.writeEndMap();

  const cbor = writer.encodeAsHex();

  const totalOutput = recipientLovelace + changeLovelace;

  return {
    cbor,
    fee: estimatedFee.toString(),
    totalInput: totalInputLovelace.toString(),
    totalOutput: totalOutput.toString(),
    change: changeLovelace.toString(),
  };
}

/**
 * Default demo configuration for Cardano Preprod. The asset is a clearly
 * labelled demo native asset — not a real stablecoin, not redeemable.
 * These values must be replaced with verified values before any testnet use.
 */
export const demoCardanoConfig: ChainAdapterConfig = {
  network: {
    id: 'cardano:preprod',
    name: 'Cardano Preprod',
    networkMagic: 2,
    explorerBaseUrl: 'https://preprod.cexplorer.io',
    providerUrl: process.env.CARDANO_PROVIDER_URL ?? 'http://localhost:8080',
    providerApiKey: process.env.CARDANO_PROVIDER_API_KEY,
    testnet: true,
  },
  asset: {
    network: 'cardano:preprod',
    policyId: process.env.CARDANO_ASSET_POLICY_ID ?? 'demo_policy_id',
    assetNameHex: process.env.CARDANO_ASSET_NAME_HEX ?? 'demo_asset_name_hex',
    decimals: Number(
      process.env.CARDANO_ASSET_DECIMALS ?? '6',
    ),
    ticker: 'tLovelace',
    displayName: 'Demo Lovelace',
    sourceOfVerification: 'local-devnet',
    verificationDate: new Date().toISOString(),
  },
};
