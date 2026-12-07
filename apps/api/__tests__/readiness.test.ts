import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { buildApp } from '../src/index';
import { healthcheck, initDb, closeDb, getPool } from '@lenspay/db';

/**
 * API readiness tests.
 *
 * These tests verify that the /ready endpoint accurately reports
 * dependency status. Tests that require a live PostgreSQL or Redis
 * connection should be run when Docker is available (Section 2, Gate 2).
 */

describe('API readiness endpoint', () => {
  let app: ReturnType<typeof buildApp>;

  beforeEach(() => {
    app = buildApp();
  });

  afterEach(async () => {
    try {
      await closeDb();
    } catch {
      // Ignore cleanup errors
    }
  });

  it('/health returns ok status', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/health',
    });
    const body = res.json() as { status: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('lenspay-api');
  });

  it('/ready reports not-ready when database is not initialized', async () => {
    // Don't call initDb, so dbReady stays false
    const res = await app.inject({
      method: 'GET',
      url: '/ready',
    });
    const body = res.json() as {
      status: string;
      service: string;
      dependencies: { database: { ok: boolean }; redis: { ok: boolean } };
    };
    // Without DATABASE_URL or a successful initDb, database should be not-ok
    expect(body.dependencies.database.ok).toBe(false);
  });

  it('healthcheck throws when pool is not initialized', async () => {
    await expect(healthcheck()).rejects.toThrow(
      'Database pool not initialized',
    );
  });

  it('getDb throws when not initialized', async () => {
    await expect(() => getPool()).toThrow(
      'Database pool not initialized',
    );
  });
});

describe('database initialization', () => {
  it('initDb accepts a DATABASE_URL string', () => {
    // initDb should not throw when given a valid URL string (connection
    // is lazy, so it won't actually connect until queried)
    expect(() => {
      initDb('postgresql://lenspay:lenspay_local_only@localhost:5432/lenspay');
    }).not.toThrow();
  });

  it('closeDb cleans up without error when not initialized', async () => {
    await expect(closeDb()).resolves.toBeUndefined();
  });
});
