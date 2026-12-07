/**
 * @lenspay/worker
 * Durable worker: OCR, chain monitoring, reconciliation and delivery jobs.
 *
 * Backed by Redis (BullMQ) for durable job processing and PostgreSQL for
 * application state. Reports readiness only when both connections are healthy.
 */

import { initDb, healthcheck } from '@lenspay/db';
import { queueManager } from './queue';
import { QUEUE_NAMES } from './jobs';
import { jobHandlers } from './handlers';

export interface WorkerConfig {
  databaseUrl: string;
  redisUrl: string;
}

export interface WorkerHealth {
  status: 'ready' | 'not-ready';
  running: boolean;
  service: string;
  dependencies: {
    database: { ok: boolean; latencyMs?: number };
    redis: { ok: boolean };
  };
}

export function createWorker(config: WorkerConfig) {
  let running = false;

  async function start(): Promise<void> {
    if (running) return;

    // Initialize PostgreSQL connection
    initDb(config.databaseUrl);

    // Register job handlers
    for (const [jobName, handler] of Object.entries(jobHandlers)) {
      const queueName = queueNameForJob(jobName);
      queueManager.registerHandler(jobName, handler);
      queueManager.startWorker(queueName, jobName);
    }

    running = true;
    // eslint-disable-next-line no-console
    console.log('[lenspay-worker] idle — ready to process jobs');
  }

  async function stop(): Promise<void> {
    if (!running) return;
    await queueManager.close();
    running = false;
  }

  async function health(): Promise<WorkerHealth> {
    const dbHealth = await healthcheck();
    const redisHealth = await queueManager.health();

    const ready =
      dbHealth.ok && redisHealth.ok && running;

    return {
      status: ready ? 'ready' : 'not-ready',
      running,
      service: 'lenspay-worker',
      dependencies: {
        database: {
          ok: dbHealth.ok,
          latencyMs: dbHealth.latencyMs,
        },
        redis: {
          ok: redisHealth.ok,
        },
      },
    };
  }

  async function enqueueDocumentProcess(
    captureId: string,
    storageKey: string,
    mimeType: string,
  ) {
    return queueManager.enqueue(
      QUEUE_NAMES.document,
      'document_process',
      { captureId, storageKey, mimeType },
    );
  }

  async function enqueueOcrExtraction(captureId: string) {
    return queueManager.enqueue(QUEUE_NAMES.document, 'ocr_extraction', {
      captureId,
    });
  }

  return { start, stop, health, enqueueDocumentProcess, enqueueOcrExtraction };
}

function queueNameForJob(jobName: string): string {
  if (jobName === 'document_process' || jobName === 'ocr_extraction') {
    return QUEUE_NAMES.document;
  }
  if (jobName === 'agent_workflow') return QUEUE_NAMES.agent;
  if (jobName === 'chain_monitor') return QUEUE_NAMES.chain;
  if (jobName === 'webhook_delivery') return QUEUE_NAMES.notifications;
  return QUEUE_NAMES.document;
}

const worker = createWorker({
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? '',
});

worker.start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[lenspay-worker] failed to start', err);
  process.exit(1);
});

export default worker;
