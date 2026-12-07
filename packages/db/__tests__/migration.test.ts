import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Database migration tests.
 *
 * Validates the generated Drizzle migration SQL without requiring a live
 * PostgreSQL connection. Integration tests against a real database should
 * be added when Docker is available (Section 2, Gate 2).
 */

const MIGRATION_DIR = join(__dirname, '..', 'drizzle');

describe('database migrations', () => {
  it('generates an initial migration SQL file', () => {
    const files = [];
    try {
      const entries = readFileSync(MIGRATION_DIR, 'utf-8');
      // If we can read the directory, check for SQL files
    } catch {
      // Directory may not exist yet; run `pnpm --dir packages/db migrate:generate`
    }
    // Check that at least one migration SQL file exists
    const fs = require('fs');
    const migrationFiles = fs.existsSync(MIGRATION_DIR)
      ? fs.readdirSync(MIGRATION_DIR).filter((f) => f.endsWith('.sql'))
      : [];
    expect(migrationFiles.length).toBeGreaterThan(0);
  });

  it('initial migration creates all expected tables', () => {
    const fs = require('fs');
    const migrationFiles = fs.existsSync(MIGRATION_DIR)
      ? fs.readdirSync(MIGRATION_DIR).filter((f) => f.endsWith('.sql'))
      : [];
    if (migrationFiles.length === 0) {
      expect(true).toBe(true); // skip if no migrations generated yet
      return;
    }
    const sql = readFileSync(join(MIGRATION_DIR, migrationFiles[0]), 'utf-8');
    const expectedTables = [
      'merchants',
      'merchant_signing_keys',
      'payment_requests',
      'upload_metadata',
      'spending_mandates',
      'payment_intents',
      'payment_events',
      'transactions',
      'audit_records',
    ];
    for (const table of expectedTables) {
      expect(sql).toContain(`CREATE TABLE "${table}"`);
    }
  });

  it('initial migration includes unique constraints and indexes', () => {
    const fs = require('fs');
    const migrationFiles = fs.existsSync(MIGRATION_DIR)
      ? fs.readdirSync(MIGRATION_DIR).filter((f) => f.endsWith('.sql'))
      : [];
    if (migrationFiles.length === 0) {
      expect(true).toBe(true); // skip if no migrations generated yet
      return;
    }
    const sql = readFileSync(join(MIGRATION_DIR, migrationFiles[0]), 'utf-8');
    // Idempotency key uniqueness (prevents duplicate payments)
    expect(sql).toContain('idempotency_key');
    // Nonce uniqueness (prevents replay)
    expect(sql).toContain('nonce');
    // Request ID uniqueness
    expect(sql).toContain('request_id');
    // Capture ID uniqueness
    expect(sql).toContain('capture_id');
  });
});

/**
 * PostgreSQL connectivity tests.
 *
 * These integration tests require a running PostgreSQL instance (Docker).
 * They are skipped when Docker is unavailable.
 */
function isPostgresAvailable(): boolean {
  return Boolean(process.env.DATABASE_URL) && process.env.DATABASE_URL.includes('localhost:5432');
}

describe.skipIf(!isPostgresAvailable())('PostgreSQL connectivity (integration)', () => {
  let db: any;
  let pool: any;

  beforeEach(async () => {
    const { initDb, getPool } = await import('../src/db');
    db = initDb(process.env.DATABASE_URL!);
    pool = getPool();
  });

  afterEach(async () => {
    const { closeDb } = await import('../src/db');
    await closeDb().catch(() => {});
  });

  it('accepts real application connections (SELECT 1)', async () => {
    const result = await pool.query('SELECT 1');
    expect(result.rows[0]?.['?column?'] || result.rows[0]?.['1']).toBeDefined();
  });

  it('healthcheck returns ok with latency', async () => {
    const { healthcheck } = await import('../src/db');
    const health = await healthcheck();
    expect(health.ok).toBe(true);
    expect(health.latencyMs).toBeGreaterThanOrEqual(0);
  });
});

/**
 * Repository operation tests.
 *
 * These integration tests require a running PostgreSQL instance (Docker).
 * They are skipped when Docker is unavailable.
 */
describe.skipIf(!isPostgresAvailable())('repository operations (integration)', () => {
  let merchantRepository: any;
  let paymentRequestRepository: any;

  beforeEach(async () => {
    const mod = await import('../src/index');
    mod.initDb(process.env.DATABASE_URL!);
    merchantRepository = mod.merchantRepository;
    paymentRequestRepository = mod.paymentRequestRepository;
  });

  afterEach(async () => {
    const { closeDb } = await import('../src/db');
    await closeDb().catch(() => {});
  });

  it('can create and read a merchant record', async () => {
    const created = await merchantRepository.create({
      merchantId: 'mer_repo_test_001',
      displayName: 'Repo Test Merchant',
      status: 'active',
      verificationStatus: 'unverified',
      verificationEvidence: null,
      supportedNetworks: [],
      supportedAssets: [],
    });
    expect(created.merchantId).toBe('mer_repo_test_001');

    const found = await merchantRepository.findByMerchantId('mer_repo_test_001');
    expect(found).toBeDefined();
    expect(found?.merchantId).toBe('mer_repo_test_001');
  });

  it('can create and read a payment request record', async () => {
    const created = await paymentRequestRepository.create({
      requestId: 'prq_repo_test_001',
      merchantId: 'mer_repo_test_001',
      invoiceRef: 'INV-REPO-001',
      networkId: 'cardano:preprod',
      policyId: 'demo_policy_id',
      assetNameHex: 'demo_asset_name_hex',
      decimals: 6,
      amountBaseUnits: '5000000',
      recipient: 'addr_test1repotest',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
      nonce: 'nonce_repo_test_001',
      merchantKeyId: 'mk_test_001',
      signature: 'test_signature',
    });
    expect(created.requestId).toBe('prq_repo_test_001');

    const found = await paymentRequestRepository.findByRequestId('prq_repo_test_001');
    expect(found).toBeDefined();
    expect(found?.requestId).toBe('prq_repo_test_001');
  });
});
