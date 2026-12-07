/**
 * @lenspay/worker
 * Typed job contracts for the durable worker queue.
 *
 * All jobs are idempotent by design: a job that triggers consequential
 * operations must be safe to process more than once. Consumers must check
 * persisted state before performing side effects.
 */

export type JobPayload = Record<string, unknown>;

export interface JobDefinition<TPayload extends JobPayload> {
  name: string;
  /** Default number of attempts before the job is considered failed. */
  attempts: number;
  /** Backoff strategy in milliseconds. */
  backoff: { type: 'fixed' | 'exponential'; delay: number };
}

/* ---------------------------------------------------------------- */
/* Job types                                                        */
/* ---------------------------------------------------------------- */

export interface DocumentProcessJobPayload extends JobPayload {
  captureId: string;
  storageKey: string;
  mimeType: string;
}

export interface OcrExtractionJobPayload extends JobPayload {
  captureId: string;
}

export interface AgentWorkflowJobPayload extends JobPayload {
  paymentRequestId: string;
  userId: string;
}

export interface ChainMonitorJobPayload extends JobPayload {
  txId: string;
  paymentId: string;
}

export interface ReconciliationJobPayload extends JobPayload {
  paymentId: string;
}

export interface WebhookDeliveryJobPayload extends JobPayload {
  url: string;
  payload: JobPayload;
}

/* ---------------------------------------------------------------- */
/* Job definitions                                                  */
/* ---------------------------------------------------------------- */

export const JOB_DEFINITIONS: Record<string, JobDefinition<JobPayload>> = {
  document_process: {
    name: 'document_process',
    attempts: 3,
    backoff: { type: 'fixed', delay: 5000 },
  },
  ocr_extraction: {
    name: 'ocr_extraction',
    attempts: 3,
    backoff: { type: 'fixed', delay: 5000 },
  },
  agent_workflow: {
    name: 'agent_workflow',
    attempts: 3,
    backoff: { type: 'exponential', delay: 10000 },
  },
  chain_monitor: {
    name: 'chain_monitor',
    attempts: 5,
    backoff: { type: 'fixed', delay: 15000 },
  },
  reconciliation: {
    name: 'reconciliation',
    attempts: 3,
    backoff: { type: 'fixed', delay: 60000 },
  },
  webhook_delivery: {
    name: 'webhook_delivery',
    attempts: 5,
    backoff: { type: 'exponential', delay: 10000 },
  },
} as const;

/* ---------------------------------------------------------------- */
/* Queue names                                                      */
/* ---------------------------------------------------------------- */

export const QUEUE_NAMES = {
  document: 'lenspay:documents',
  agent: 'lenspay:agent',
  chain: 'lenspay:chain',
  notifications: 'lenspay:notifications',
} as const;
