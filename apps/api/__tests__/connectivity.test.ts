import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildApp } from '../src/index';
import { closeDb } from '@lenspay/db';

/**
 * API readiness tests against infrastructure availability.
 *
 * These tests verify that the /ready endpoint accurately reports
 * dependency status when PostgreSQL and/or Redis are unavailable.
 */

describe('API readiness when PostgreSQL is unavailable', () => {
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
    expect(body.dependencies.database.ok).toBe(false);
    expect(body.status).toBe('not-ready');
  });
});

describe('API readiness when Redis is unavailable', () => {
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

  it('/ready reports redis ok when Redis client is not configured', async () => {
    // Without REDIS_URL, redis client is null, so /ready treats redis as OK
    const res = await app.inject({
      method: 'GET',
      url: '/ready',
    });
    const body = res.json() as {
      status: string;
      dependencies: { database: { ok: boolean }; redis: { ok: boolean } };
    };
    expect(body.dependencies.redis.ok).toBe(true);
  });
});

/**
 * API readiness integration test.
 *
 * Requires running PostgreSQL and Redis (Docker).
 * Skipped when Docker is unavailable.
 */
function isInfrastructureAvailable(): boolean {
  return Boolean(process.env.DATABASE_URL) && Boolean(process.env.REDIS_URL);
}

describe.skipIf(!isInfrastructureAvailable())('API readiness (integration)', () => {
  let app: ReturnType<typeof buildApp>;

  beforeEach(async () => {
    app = buildApp();
  });

  afterEach(async () => {
    try {
      await closeDb();
    } catch {
      // Ignore cleanup errors
    }
  });

  it('/ready reports ready when both PostgreSQL and Redis are available', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/ready',
    });
    const body = res.json() as {
      status: string;
      dependencies: { database: { ok: boolean }; redis: { ok: boolean } };
    };
    expect(body.status).toBe('ready');
    expect(body.dependencies.database.ok).toBe(true);
    expect(body.dependencies.redis.ok).toBe(true);
  });
});
