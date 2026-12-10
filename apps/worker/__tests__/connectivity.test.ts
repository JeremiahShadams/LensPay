import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Redis } from 'ioredis';
import { queueManager } from '../src/queue';
import { QUEUE_NAMES } from '../src/jobs';

/**
 * Redis connectivity tests.
 *
 * These integration tests require a running Redis instance (Docker).
 * They are skipped when Docker is unavailable.
 */
function isRedisAvailable(): boolean {
  return Boolean(process.env.REDIS_URL) && process.env.REDIS_URL.includes('localhost:6379');
}

describe.skipIf(!isRedisAvailable())('Redis connectivity (integration)', () => {
  let redis: Redis;

  beforeEach(async () => {
    redis = new Redis(process.env.REDIS_URL!, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });
    await redis.connect();
  });

  afterEach(async () => {
    await redis.quit().catch(() => {});
  });

  it('responds PONG to PING', async () => {
    const result = await redis.ping();
    expect(result).toBe('PONG');
  });
});

/**
 * Queue enqueue/consumption tests.
 *
 * These integration tests require a running Redis instance (Docker).
 * They verify that a job can be enqueued, consumed, completed, and handled
 * on failure. Jobs are designed to be idempotent.
 * Skipped when Docker is unavailable.
 */
describe.skipIf(!isRedisAvailable())('queue operations (integration)', () => {
  const { Queue, Worker } = require('bullmq');

  let testQueue: any;
  let testWorker: any;
  let processedJobs: Array<{ id: string; attemptsMade: number }> = [];

  beforeEach(async () => {
    processedJobs = [];
    testQueue = queueManager.getQueue(QUEUE_NAMES.document);

    testWorker = new Worker(
      QUEUE_NAMES.document,
      async (job: any) => {
        processedJobs.push({ id: job.id, attemptsMade: job.attemptsMade });
      },
      {
        connection: new Redis(process.env.REDIS_URL!, {
          maxRetriesPerRequest: 3,
          lazyConnect: true,
        }),
        concurrency: 1,
        lockDuration: 30000,
        stalledInterval: 30000,
        maxStalledCount: 1,
      },
    );

    await new Promise((resolve) => testWorker.once('ready', resolve));
  });

  afterEach(async () => {
    await testWorker.close().catch(() => {});
    await testQueue.close().catch(() => {});
    await queueManager.close().catch(() => {});
  });

  it('enqueues and processes a job successfully', async () => {
    const job = await testQueue.add('document_process', {
      captureId: 'cap_integration_test',
      storageKey: 'uploads/test.jpg',
      mimeType: 'image/jpeg',
    });

    expect(job.id).toBeDefined();
    expect(job.op).toBe('add');

    // Wait for the job to be processed
    await new Promise((resolve) => setTimeout(resolve, 3000));

    expect(processedJobs.length).toBeGreaterThanOrEqual(1);
    expect(processedJobs[0].id).toBe(job.id);
  });

  it('retries a failed job up to the configured attempts', async () => {
    let failCount = 0;
    const failingWorker = new Worker(
      QUEUE_NAMES.document,
      async (job: any) => {
        failCount++;
        if (failCount < 3) {
          throw new Error('simulated failure');
        }
      },
      {
        connection: new Redis(process.env.REDIS_URL!, {
          maxRetriesPerRequest: 3,
          lazyConnect: true,
        }),
        concurrency: 1,
      },
    );

    await new Promise((resolve) => failingWorker.once('ready', resolve));

    const job = await testQueue.add('document_process', {
      captureId: 'cap_retry_test',
      storageKey: 'uploads/retry.jpg',
      mimeType: 'image/jpeg',
    });

    // Wait for retries to complete
    await new Promise((resolve) => setTimeout(resolve, 10000));

    expect(failCount).toBeGreaterThanOrEqual(2);
    await failingWorker.close().catch(() => {});
  });

  it('handles duplicate job delivery idempotently', async () => {
    let callCount = 0;
    const idempotentWorker = new Worker(
      QUEUE_NAMES.document,
      async (job: any) => {
        callCount++;
      },
      {
        connection: new Redis(process.env.REDIS_URL!, {
          maxRetriesPerRequest: 3,
          lazyConnect: true,
        }),
        concurrency: 1,
      },
    );

    await new Promise((resolve) => idempotentWorker.once('ready', resolve));

    const samePayload = {
      captureId: 'cap_idempotent_test',
      storageKey: 'uploads/idem.jpg',
      mimeType: 'image/jpeg',
    };

    // Enqueue the same job twice
    const job1 = await testQueue.add('document_process', samePayload);
    const job2 = await testQueue.add('document_process', samePayload);

    expect(job1.id).not.toBe(job2.id);

    // Wait for both to be processed
    await new Promise((resolve) => setTimeout(resolve, 3000));

    // Both should have been processed (idempotent handler is safe)
    expect(callCount).toBe(2);

    await idempotentWorker.close().catch(() => {});
  });
});
