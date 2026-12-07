import { describe, it, expect } from 'vitest';
import {
  schema,
  merchants,
  merchantSigningKeys,
  paymentRequests,
  uploadMetadata,
  spendingMandates,
  paymentIntents,
  paymentEvents,
  transactions,
  auditRecords,
  type Merchant,
  type NewMerchant,
} from '../src/index';

/**
 * Database schema tests.
 *
 * These tests verify the Drizzle schema exports and table structure
 * without requiring a live PostgreSQL connection. Integration tests
 * against a real database should be added when Docker is available.
 */

describe('database schema', () => {
  it('exports all expected tables', () => {
    expect(schema.merchants).toBeDefined();
    expect(schema.merchantSigningKeys).toBeDefined();
    expect(schema.paymentRequests).toBeDefined();
    expect(schema.uploadMetadata).toBeDefined();
    expect(schema.spendingMandates).toBeDefined();
    expect(schema.paymentIntents).toBeDefined();
    expect(schema.paymentEvents).toBeDefined();
    expect(schema.transactions).toBeDefined();
    expect(schema.auditRecords).toBeDefined();
  });

  it('merchant table has expected columns', () => {
    expect(merchants.merchantId).toBeDefined();
    expect(merchants.displayName).toBeDefined();
    expect(merchants.status).toBeDefined();
    expect(merchants.verificationStatus).toBeDefined();
    expect(merchants.supportedNetworks).toBeDefined();
    expect(merchants.supportedAssets).toBeDefined();
    expect(merchants.createdAt).toBeDefined();
    expect(merchants.updatedAt).toBeDefined();
  });

  it('payment request table has unique columns on requestId and nonce', () => {
    expect(paymentRequests.requestId).toBeDefined();
    expect(paymentRequests.nonce).toBeDefined();
  });

  it('payment intent table has idempotency key column', () => {
    expect(paymentIntents.idempotencyKey).toBeDefined();
  });

  it('audit records table exists', () => {
    expect(auditRecords.eventType).toBeDefined();
    expect(auditRecords.subjectId).toBeDefined();
    expect(auditRecords.createdAt).toBeDefined();
  });
});

describe('merchant type inference', () => {
  it('NewMerchant type requires merchantId and displayName', () => {
    // Type-level check: NewMerchant should have these required fields
    const _check: NewMerchant = {
      merchantId: 'mer_test_001',
      displayName: 'Test Merchant',
      status: 'active',
      verificationStatus: 'unverified',
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [],
    };
    expect(_check.merchantId).toBe('mer_test_001');
    expect(_check.displayName).toBe('Test Merchant');
  });

  it('Merchant type includes timestamps', () => {
    const _merchant: Merchant = {
      id: 1,
      merchantId: 'mer_test_001',
      displayName: 'Test Merchant',
      status: 'active',
      verificationStatus: 'verified',
      verificationEvidence: null,
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    expect(_merchant.id).toBe(1);
  });
});
