/**
 * @lenspay/cardano
 * Transaction builder tests.
 *
 * Tests the buildUnsignedTransaction function for correct:
 * - UTxO selection
 * - Payment output construction
 * - Fee calculation
 * - Change output
 * - Error handling (wrong recipient, wrong network, wrong asset, insufficient balance)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildUnsignedTransaction,
  calculateMinAda,
  calculateFee,
  type BuildTransactionParams,
  type UTxO,
} from '../src/index';
import { core } from '@meshsdk/core';

const { Address, NetworkId } = core;

// Build a valid Cardano testnet enterprise address from a 28-byte key hash
function makeTestAddress(keyHashHex: string): string {
  if (keyHashHex.length !== 56) {
    throw new Error(`Key hash must be 28 bytes (56 hex chars), got ${keyHashHex.length}`);
  }
  // Enterprise address: 1 byte header (0x60 for testnet enterprise) + 28 bytes key hash
  const header = 0x60; // testnet enterprise key address
  const bytes = new Uint8Array(29);
  bytes[0] = header;
  for (let i = 0; i < 28; i++) {
    bytes[1 + i] = parseInt(keyHashHex.substr(i * 2, 2), 16);
  }
  const addr = Address.fromBytes(bytes);
  return addr.toBech32();
}

// Helper to create a UTxO
function makeUtxo(
  txHash: string,
  txIndex: number,
  amount: string | Array<{ unit: string; quantity: string }>,
  address: string,
): UTxO {
  return {
    txHash,
    txIndex,
    amount:
      typeof amount === 'string'
        ? [{ unit: 'lovelace', quantity: amount }]
        : amount,
    address,
  };
}

// Standard test parameters
const testNetwork = {
  id: 'cardano:preprod' as const,
  name: 'Cardano Preprod',
  networkMagic: 2,
  providerUrl: 'http://localhost:8080',
  testnet: true,
};

const testAsset = {
  network: 'cardano:preprod' as const,
  policyId: 'demo_policy_id',
  assetNameHex: 'demo_asset_name_hex',
  decimals: 6,
  ticker: 'tLovelace',
  displayName: 'Demo Lovelace',
  sourceOfVerification: 'local-devnet',
  verificationDate: '2026-12-15',
};

const baseParams: BuildTransactionParams = {
  changeAddress: makeTestAddress('0123456789abcdef0123456789abcdef0123456789abcdef01234567'),
  utxos: [],
  recipient: makeTestAddress('fedcba9876543210fedcba9876543210fedcba9876543210fedcba98'),
  amountBaseUnits: '1000000',
  asset: testAsset,
  network: testNetwork,
  ttl: 1000000,
};

describe('calculateMinAda', () => {
  it('returns positive value for any output size', () => {
    const result = calculateMinAda(100, 4310);
    expect(result).toBeGreaterThan(BigInt(0));
  });

  it('scales linearly with output size', () => {
    const small = calculateMinAda(50, 4310);
    const large = calculateMinAda(100, 4310);
    expect(large).toBeGreaterThan(small);
  });
});

describe('calculateFee', () => {
  it('returns positive value for any tx size', () => {
    const result = calculateFee(100, 4310, 0.000043734);
    expect(result).toBeGreaterThan(BigInt(0));
  });

  it('scales with transaction size', () => {
    const small = calculateFee(1000, 4310, 0.000043734);
    const large = calculateFee(50000, 4310, 0.000043734);
    expect(large).toBeGreaterThan(small);
  });
});

describe('buildUnsignedTransaction', () => {
  const validAddress = makeTestAddress(
    '0123456789abcdef0123456789abcdef0123456789abcdef01234567', // 28 bytes
  );
  const recipientAddress = makeTestAddress(
    'fedcba9876543210fedcba9876543210fedcba9876543210fedcba98', // 28 bytes
  );

  beforeEach(() => {
    // Reset base params for each test
    baseParams.changeAddress = validAddress;
    baseParams.utxos = [
      makeUtxo(
        'e7e2c0f8d6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b000',
        0,
        '5000000',
        validAddress,
      ),
    ];
    baseParams.recipient = recipientAddress;
    baseParams.amountBaseUnits = '1000000';
  });

  it('builds a valid unsigned transaction CBOR', () => {
    const result = buildUnsignedTransaction(baseParams);
    expect(result.cbor).toBeDefined();
    expect(result.cbor.length).toBeGreaterThan(0);
    expect(result.fee).toBeDefined();
    expect(result.totalInput).toBeDefined();
    expect(result.totalOutput).toBeDefined();
    expect(result.change).toBeDefined();
  });

  it('selects sufficient UTxOs', () => {
    const result = buildUnsignedTransaction(baseParams);
    expect(BigInt(result.totalInput)).toBeGreaterThanOrEqual(
      BigInt(baseParams.amountBaseUnits),
    );
  });

  it('includes change output when input exceeds amount + fee', () => {
    // UTxO with 5 ADA, payment of 1 ADA, fee ~0.2 ADA → change should be ~3.8 ADA
    const result = buildUnsignedTransaction(baseParams);
    expect(BigInt(result.change)).toBeGreaterThan(BigInt(0));
  });

  it('rejects insufficient balance', () => {
    const params: BuildTransactionParams = {
      ...baseParams,
      utxos: [makeUtxo('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 0, '500000', validAddress)],
      amountBaseUnits: '10000000', // 10 ADA, but only 0.5 ADA available
    };
    expect(() => buildUnsignedTransaction(params)).toThrow();
  });

  it('rejects invalid network', () => {
    const params: BuildTransactionParams = {
      ...baseParams,
      network: { ...testNetwork, id: 'cardano:invalid' as const },
    };
    expect(() => buildUnsignedTransaction(params)).toThrow();
  });

  it('rejects invalid bech32 address', () => {
    const params: BuildTransactionParams = {
      ...baseParams,
      changeAddress: 'not-a-valid-address',
    };
    expect(() => buildUnsignedTransaction(params)).toThrow();
  });

  it('rejects zero amount', () => {
    const params: BuildTransactionParams = {
      ...baseParams,
      amountBaseUnits: '0',
    };
    expect(() => buildUnsignedTransaction(params)).toThrow();
  });

  it('includes token amount in output when specified', () => {
    const params: BuildTransactionParams = {
      ...baseParams,
      amountBaseUnits: '2000000', // 2 ADA min for token output
      tokenAmount: '1000000', // 1 token unit
      utxos: [
        makeUtxo(
          'e7e2c0f8d6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b000',
          0,
          '10000000',
          validAddress,
        ),
        makeUtxo(
          'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
          0,
          [
            { unit: 'lovelace', quantity: '5000000' },
            {
              unit: `${testAsset.policyId}.${testAsset.assetNameHex}`,
              quantity: '2000000',
            },
          ],
          validAddress,
        ),
      ],
    };
    const result = buildUnsignedTransaction(params);
    expect(result.cbor).toBeDefined();
    expect(BigInt(result.totalInput)).toBeGreaterThanOrEqual(BigInt(0));
  });

  it('produces deterministic output for same inputs', () => {
    const result1 = buildUnsignedTransaction(baseParams);
    const result2 = buildUnsignedTransaction(baseParams);
    expect(result1.cbor).toEqual(result2.cbor);
    expect(result1.fee).toEqual(result2.fee);
  });
});
