/**
 * @lenspay/db
 * PostgreSQL schema, migrations and repositories for LensPay application state.
 *
 * Exports the Drizzle schema, database connection helpers, and repository
 * singletons. All database access goes through this module.
 */

export { initDb, getDb, getPool, getClient, healthcheck, closeDb, schema } from './db';
export type { DbConfig } from './db';

export * from './schema';

export {
  merchantRepository,
  merchantSigningKeyRepository,
} from './repositories/merchant.repository';
export { uploadRepository } from './repositories/upload.repository';
export { paymentRequestRepository } from './repositories/payment-request.repository';
export { spendingMandateRepository } from './repositories/spending-mandate.repository';
export { paymentIntentRepository } from './repositories/payment-intent.repository';
export { paymentEventRepository } from './repositories/payment-event.repository';
export { transactionRepository } from './repositories/transaction.repository';
export { auditRecordRepository } from './repositories/audit-record.repository';
