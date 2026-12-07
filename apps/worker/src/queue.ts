/**
 * @lenspay/worker
 * Redis-backed durable queue using BullMQ.
 *
 * Provides a QueueManager that creates BullMQ queues and workers with
 * retry, backoff, and failure handling. Jobs are idempotent by design.
 */

import { Queue, Worker, type Job } from 'bullmq';
import { Redis } from 'ioredis';
import { JOB_DEFINITIONS, JobDefinition, QUEUE_NAMES } from './jobs';

/**
 * QueueManager creates and manages BullMQ queues and workers.
 *
 * Each queue has a dedicated worker that processes jobs with the retry
 * and backoff configuration from the job definition.
 */

interface QueueWorkerPair {
  queue: Queue;
  worker: Worker;
}

export class QueueManager {
  private connections = new Map<string, Redis>();
  private queues = new Map<string, Queue>();
  private workers = new Map<string, Worker>();
  private jobHandlers = new Map<string, (job: Job) => Promise<void>>();

  private redisUrl: string;

  constructor(redisUrl: string) {
    this.redisUrl = redisUrl;
  }

  private getConnection(queueName: string): Redis {
    let conn = this.connections.get(queueName);
    if (!conn) {
      conn = new Redis(this.redisUrl, {
        maxRetriesPerRequest: 3,
        lazyConnect: true,
      });
      conn.on('error', (err) => {
        // eslint-disable-next-line no-console
        console.error(`[lenspay-worker] Redis error for ${queueName}`, err.message);
      });
      this.connections.set(queueName, conn);
    }
    return conn;
  }

  /**
   * Register a job handler for a job definition name. The handler is
   * invoked when a job of that type is dequeued.
   */
  registerHandler(jobName: string, handler: (job: Job) => Promise<void>): void {
    this.jobHandlers.set(jobName, handler);
  }

  /**
   * Get or create a BullMQ queue for the given queue name.
   */
  getQueue(queueName: string): Queue {
    let queue = this.queues.get(queueName);
    if (!queue) {
      queue = new Queue(queueName, {
        connection: this.getConnection(queueName),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'fixed', delay: 5000 },
          removeOnComplete: 100,
          removeOnFail: 50,
        },
      });
      this.queues.set(queueName, queue);
    }
    return queue;
  }

  /**
   * Start a worker for a queue that processes jobs of a specific type.
   */
  startWorker(queueName: string, jobName: string): Worker {
    const queue = this.getQueue(queueName);
    const definition = JOB_DEFINITIONS[jobName as keyof typeof JOB_DEFINITIONS];
    const handler = this.jobHandlers.get(jobName);

    if (!handler) {
      throw new Error(`No handler registered for job type: ${jobName}`);
    }

    const worker = new Worker(
      queueName,
      async (job: Job) => {
        // eslint-disable-next-line no-console
        console.log(
          `[lenspay-worker] processing job ${job.id} of type ${jobName} (attempt ${job.attemptsMade + 1})`,
        );
        await handler(job);
      },
      {
        connection: this.getConnection(queueName),
        ...(definition && {
          autorun: false,
          concurrency: 1,
        }),
        lockDuration: 30000,
        stalledInterval: 30000,
        maxStalledCount: 1,
      },
    );

    worker.on('completed', (job) => {
      // eslint-disable-next-line no-console
      console.log(
        `[lenspay-worker] job ${job.id} of type ${jobName} completed`,
      );
    });

    worker.on('failed', (job, err) => {
      // eslint-disable-next-line no-console
      console.error(
        `[lenspay-worker] job ${job?.id} of type ${jobName} failed:`,
        err instanceof Error ? err.message : String(err),
      );
    });

    worker.on('error', (err) => {
      // eslint-disable-next-line no-console
      console.error(`[lenspay-worker] worker error for ${jobName}`, err.message);
    });

    worker.run().catch((err) => {
      // eslint-disable-next-line no-console
      console.error(`[lenspay-worker] failed to run worker for ${jobName}`, err);
    });

    this.workers.set(jobName, worker);
    return worker;
  }

  /**
   * Enqueue a job with the given definition options merged over defaults.
   */
  async enqueue(
    queueName: string,
    jobName: string,
    payload: Record<string, unknown>,
    opts?: { delay?: number; attempts?: number },
  ) {
    const queue = this.getQueue(queueName);
    const definition = JOB_DEFINITIONS[jobName as keyof typeof JOB_DEFINITIONS];
    return queue.add(jobName, payload, {
      attempts: opts?.attempts ?? definition?.attempts ?? 3,
      backoff: opts?.delay !== undefined
        ? { type: 'fixed', delay: opts.delay }
        : definition?.backoff ?? { type: 'fixed', delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 50,
    });
  }

  async health(): Promise<{ ok: boolean; details: Record<string, boolean> }> {
    const details: Record<string, boolean> = {};
    let ok = true;

    for (const [queueName, conn] of this.connections) {
      try {
        const result = await conn.ping();
        details[queueName] = result === 'PONG';
        if (result !== 'PONG') ok = false;
      } catch {
        details[queueName] = false;
        ok = false;
      }
    }

    return { ok, details };
  }

  async close(): Promise<void> {
    for (const worker of this.workers.values()) {
      await worker.close();
    }
    for (const queue of this.queues.values()) {
      await queue.close();
    }
    for (const conn of this.connections.values()) {
      await conn.quit();
    }
    this.queues.clear();
    this.workers.clear();
    this.connections.clear();
  }
}

export const queueManager = new QueueManager(
  process.env.REDIS_URL ?? 'redis://localhost:6379',
);
