import { describe, it, expect } from 'vitest';
import { JOB_DEFINITIONS, QUEUE_NAMES } from '../src/jobs';

/**
 * Job contract tests.
 *
 * These tests verify the job definitions and queue names without requiring
 * a live Redis connection. Integration tests against Redis should be added
 * when Docker is available.
 */

describe('job definitions', () => {
  it('defines all expected job types', () => {
    expect(JOB_DEFINITIONS.document_process).toBeDefined();
    expect(JOB_DEFINITIONS.ocr_extraction).toBeDefined();
    expect(JOB_DEFINITIONS.agent_workflow).toBeDefined();
    expect(JOB_DEFINITIONS.chain_monitor).toBeDefined();
    expect(JOB_DEFINITIONS.reconciliation).toBeDefined();
    expect(JOB_DEFINITIONS.webhook_delivery).toBeDefined();
  });

  it('document_process job has retry and backoff config', () => {
    const def = JOB_DEFINITIONS.document_process;
    expect(def.attempts).toBeGreaterThanOrEqual(3);
    expect(def.backoff.type).toBe('fixed');
    expect(def.backoff.delay).toBe(5000);
  });

  it('chain_monitor job has more attempts for reliability', () => {
    const def = JOB_DEFINITIONS.chain_monitor;
    expect(def.attempts).toBeGreaterThanOrEqual(5);
  });

  it('agent_workflow uses exponential backoff', () => {
    const def = JOB_DEFINITIONS.agent_workflow;
    expect(def.backoff.type).toBe('exponential');
  });
});

describe('queue names', () => {
  it('defines all expected queue names', () => {
    expect(QUEUE_NAMES.document).toBe('lenspay:documents');
    expect(QUEUE_NAMES.agent).toBe('lenspay:agent');
    expect(QUEUE_NAMES.chain).toBe('lenspay:chain');
    expect(QUEUE_NAMES.notifications).toBe('lenspay:notifications');
  });
});
