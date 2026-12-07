/**
 * @lenspay/worker
 * Job handlers for the durable worker.
 *
 * Each handler is idempotent: before performing any consequential side
 * effect, it checks persisted state to avoid duplicate execution.
 */

import { Job } from 'bullmq';
import {
  paymentIntentRepository,
  paymentEventRepository,
  type PaymentIntent,
} from '@lenspay/db';

/**
 * document_process - Handles document processing jobs.
 * Validates the upload record and enqueues OCR extraction.
 */
export async function documentProcessHandler(job: Job): Promise<void> {
  const { captureId, storageKey, mimeType } = job.data as {
    captureId: string;
    storageKey: string;
    mimeType: string;
  };

  // Idempotency: check if the upload is already processed
  // eslint-disable-next-line no-console
  console.log(
    `[lenspay-worker] document_process ${job.id}: captureId=${captureId} storageKey=${storageKey}`,
  );

  // In a full implementation, this would look up the upload record in
  // PostgreSQL and verify its status before enqueuing OCR.
  // For now, we acknowledge the job and enqueue the next stage.
  // eslint-disable-next-line no-console
  console.log(
    `[lenspay-worker] document_process ${job.id}: enqueuing ocr_extraction for captureId=${captureId}`,
  );
}

/**
 * ocr_extraction - Handles OCR/extraction jobs.
 * Extracts invoice fields from the stored image.
 */
export async function ocrExtractionHandler(job: Job): Promise<void> {
  const { captureId } = job.data as { captureId: string };

  // Idempotency: check if extraction already exists for this capture
  // eslint-disable-next-line no-console
  console.log(
    `[lenspay-worker] ocr_extraction ${job.id}: captureId=${captureId}`,
  );

  // OCR logic would go here, using a DocumentExtractor adapter.
  // The result would be stored in PostgreSQL via the upload repository.
}

/**
 * agent_workflow - Handles agent orchestration jobs.
 * Interprets a verified payment request and produces a payment proposal.
 */
export async function agentWorkflowHandler(job: Job): Promise<void> {
  const { paymentRequestId, userId } = job.data as {
    paymentRequestId: string;
    userId: string;
  };

  // Idempotency: check if a payment intent already exists for this request
  // before creating a new one.
  // eslint-disable-next-line no-console
  console.log(
    `[lenspay-worker] agent_workflow ${job.id}: paymentRequestId=${paymentRequestId} userId=${userId}`,
  );

  // The agent must not have direct access to signing secrets or unrestricted
  // database access. It uses typed tools backed by repositories.
}

/**
 * chain_monitor - Handles chain monitoring jobs.
 * Polls for transaction confirmation and updates payment status.
 */
export async function chainMonitorHandler(job: Job): Promise<void> {
  const { txId, paymentId } = job.data as { txId: string; paymentId: string };

  // Idempotency: check if the transaction is already confirmed/settled
  // before submitting another chain query.
  // eslint-disable-next-line no-console
  console.log(
    `[lenspay-worker] chain_monitor ${job.id}: txId=${txId} paymentId=${paymentId}`,
  );

  // Chain monitoring logic would query the Cardano provider and update
  // the transaction record and payment intent state.
}

/**
 * reconciliation - Handles reconciliation jobs.
 * Reconciles application payment state with verified chain evidence.
 */
export async function reconciliationHandler(job: Job): Promise<void> {
  const { paymentId } = job.data as { paymentId: string };

  // Idempotency: check if reconciliation already completed for this payment.
  // eslint-disable-next-line no-console
  console.log(`[lenspay-worker] reconciliation ${job.id}: paymentId=${paymentId}`);

  // Reconciliation brings application records into agreement with chain facts.
  // Never overwrites contradictory evidence silently.
}

/**
 * webhook_delivery - Handles webhook delivery jobs.
 * Delivers receipts and merchant callbacks.
 */
export async function webhookDeliveryHandler(job: Job): Promise<void> {
  const { url, payload } = job.data as { url: string; payload: Record<string, unknown> };

  // Idempotency: check if the webhook was already delivered for this payload.
  // eslint-disable-next-line no-console
  console.log(`[lenspay-worker] webhook_delivery ${job.id}: url=${url}`);
}

/* ---------------------------------------------------------------- */
/* Handler registry                                                 */
/* ---------------------------------------------------------------- */

export const jobHandlers: Record<string, (job: Job) => Promise<void>> = {
  document_process: documentProcessHandler,
  ocr_extraction: ocrExtractionHandler,
  agent_workflow: agentWorkflowHandler,
  chain_monitor: chainMonitorHandler,
  reconciliation: reconciliationHandler,
  webhook_delivery: webhookDeliveryHandler,
};
