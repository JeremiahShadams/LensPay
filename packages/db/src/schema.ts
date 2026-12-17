import {
  pgTable,
  serial,
  text,
  varchar,
  timestamp,
  integer,
  boolean,
  jsonb,
  index,
  uniqueIndex,
  pgEnum,
} from 'drizzle-orm/pg-core';

/* ---------------------------------------------------------------- */
/* Enums                                                            */
/* ---------------------------------------------------------------- */

export const paymentStateEnum = pgEnum('payment_state', [
  'CREATED',
  'CAPTURED',
  'EXTRACTED',
  'VERIFIED',
  'PROPOSED',
  'AWAITING_AUTHORIZATION',
  'AUTHORIZED',
  'SUBMITTED',
  'CONFIRMING',
  'SETTLED',
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
  'FAILED',
  'REQUIRES_REVIEW',
  'RECONCILIATION_REQUIRED',
]);

export const merchantStatusEnum = pgEnum('merchant_status', [
  'active',
  'inactive',
]);

export const merchantVerificationStatusEnum = pgEnum('merchant_verification_status', [
  'unverified',
  'verified',
]);

export const keyStatusEnum = pgEnum('key_status', ['active', 'revoked']);

export const uploadStatusEnum = pgEnum('upload_status', [
  'uploading',
  'uploaded',
  'processing',
  'processed',
  'failed',
]);

export const mandateStatusEnum = pgEnum('mandate_status', ['active', 'revoked', 'expired']);

export const auditEventTypeEnum = pgEnum('audit_event_type', [
  'merchant_created',
  'key_registered',
  'key_revoked',
  'payment_request_verified',
  'payment_request_rejected',
  'payment_intent_created',
  'policy_evaluated',
  'wallet_authorized',
  'transaction_submitted',
  'transaction_confirmed',
  'transaction_settled',
  'transaction_failed',
  'replay_detected',
  'policy_denied',
]);

/* ---------------------------------------------------------------- */
/* Tables                                                           */
/* ---------------------------------------------------------------- */

export const merchants = pgTable(
  'merchants',
  {
    id: serial('id').primaryKey(),
    merchantId: varchar('merchant_id', { length: 64 }).notNull().unique(),
    displayName: varchar('display_name', { length: 255 }).notNull(),
    status: merchantStatusEnum('status').notNull().default('active'),
    verificationStatus: merchantVerificationStatusEnum('verification_status')
      .notNull()
      .default('unverified'),
    verificationEvidence: text('verification_evidence'),
    supportedNetworks: text('supported_networks').array().notNull().default([]),
    supportedAssets: jsonb('supported_assets').notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantIdIdx: uniqueIndex('merchants_merchant_id_idx').on(table.merchantId),
  }),
);

export const merchantSigningKeys = pgTable(
  'merchant_signing_keys',
  {
    id: serial('id').primaryKey(),
    merchantId: varchar('merchant_id', { length: 64 })
      .notNull()
      .references(() => merchants.merchantId, { onDelete: 'cascade' }),
    keyId: varchar('key_id', { length: 64 }).notNull(),
    publicKeyPem: text('public_key_pem').notNull(),
    status: keyStatusEnum('status').notNull().default('active'),
    validFrom: timestamp('valid_from', { withTimezone: true }).notNull(),
    validTo: timestamp('valid_to', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    merchantKeyIdx: index('merchant_signing_keys_merchant_id_idx').on(table.merchantId),
    keyIdIdx: uniqueIndex('merchant_signing_keys_key_id_idx').on(table.keyId),
    merchantKeyUnique: uniqueIndex('merchant_signing_keys_merchant_key_idx').on(
      table.merchantId,
      table.keyId,
    ),
  }),
);

export const paymentRequests = pgTable(
  'payment_requests',
  {
    id: serial('id').primaryKey(),
    requestId: varchar('request_id', { length: 128 }).notNull().unique(),
    merchantId: varchar('merchant_id', { length: 64 })
      .notNull()
      .references(() => merchants.merchantId, { onDelete: 'restrict' }),
    invoiceRef: varchar('invoice_ref', { length: 128 }).notNull(),
    networkId: varchar('network_id', { length: 64 }).notNull(),
    policyId: varchar('policy_id', { length: 128 }).notNull(),
    assetNameHex: varchar('asset_name_hex', { length: 128 }).notNull(),
    decimals: integer('decimals').notNull(),
    amountBaseUnits: text('amount_base_units').notNull(),
    recipient: text('recipient').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    nonce: varchar('nonce', { length: 128 }).notNull().unique(),
    merchantKeyId: varchar('merchant_key_id', { length: 64 }).notNull(),
    signature: text('signature').notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verifiedBy: varchar('verified_by', { length: 128 }),
    keyIdUsed: varchar('key_id_used', { length: 64 }),
    createdAtApp: timestamp('created_at_app', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    requestIdIdx: uniqueIndex('payment_requests_request_id_idx').on(table.requestId),
    nonceIdx: uniqueIndex('payment_requests_nonce_idx').on(table.nonce),
    merchantIdIdx: index('payment_requests_merchant_id_idx').on(table.merchantId),
  }),
);

export const uploadMetadata = pgTable(
  'upload_metadata',
  {
    id: serial('id').primaryKey(),
    captureId: varchar('capture_id', { length: 128 }).notNull().unique(),
    storageKey: text('storage_key').notNull(),
    originalFilename: varchar('original_filename', { length: 255 }),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    status: uploadStatusEnum('status').notNull().default('uploading'),
    userId: varchar('user_id', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    captureIdIdx: uniqueIndex('upload_metadata_capture_id_idx').on(table.captureId),
  }),
);

export const spendingMandates = pgTable(
  'spending_mandates',
  {
    id: serial('id').primaryKey(),
    mandateId: varchar('mandate_id', { length: 128 }).notNull().unique(),
    merchantId: varchar('merchant_id', { length: 64 })
      .notNull()
      .references(() => merchants.merchantId, { onDelete: 'restrict' }),
    userId: varchar('user_id', { length: 128 }).notNull(),
    status: mandateStatusEnum('status').notNull().default('active'),
    validFrom: timestamp('valid_from', { withTimezone: true }).notNull(),
    validTo: timestamp('valid_to', { withTimezone: true }).notNull(),
    maxPaymentBaseUnits: text('max_payment_base_units').notNull(),
    cumulativeBudgetBaseUnits: text('cumulative_budget_base_units').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    mandateIdIdx: uniqueIndex('spending_mandates_mandate_id_idx').on(table.mandateId),
    merchantUserIdx: index('spending_mandates_merchant_user_idx').on(
      table.merchantId,
      table.userId,
    ),
  }),
);

export const paymentIntents = pgTable(
  'payment_intents',
  {
    id: serial('id').primaryKey(),
    paymentId: varchar('payment_id', { length: 128 }).notNull().unique(),
    requestId: varchar('request_id', { length: 128 })
      .notNull()
      .references(() => paymentRequests.requestId, { onDelete: 'restrict' }),
    userId: varchar('user_id', { length: 128 }).notNull(),
    state: paymentStateEnum('state').notNull().default('CREATED'),
    amountBaseUnits: text('amount_base_units').notNull(),
    policyId: varchar('policy_id', { length: 128 }).notNull(),
    assetNameHex: varchar('asset_name_hex', { length: 128 }).notNull(),
    decimals: integer('decimals').notNull(),
    recipient: text('recipient').notNull(),
    networkId: varchar('network_id', { length: 64 }).notNull(),
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull().unique(),
    mandateId: varchar('mandate_id', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    paymentIdIdx: uniqueIndex('payment_intents_payment_id_idx').on(table.paymentId),
    idempotencyKeyIdx: uniqueIndex('payment_intents_idempotency_key_idx').on(
      table.idempotencyKey,
    ),
    requestIdIdx: index('payment_intents_request_id_idx').on(table.requestId),
  }),
);

export const paymentEvents = pgTable(
  'payment_events',
  {
    id: text('id').primaryKey(),
    paymentId: varchar('payment_id', { length: 128 })
      .notNull()
      .references(() => paymentIntents.paymentId, { onDelete: 'cascade' }),
    fromState: paymentStateEnum('from_state'),
    toState: paymentStateEnum('to_state').notNull(),
    eventType: text('event_type').notNull(),
    reasonCode: varchar('reason_code', { length: 64 }),
    reasonMessage: text('reason_message'),
    metadata: jsonb('metadata'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    paymentIdIdx: index('payment_events_payment_id_idx').on(table.paymentId),
    occurredAtIdx: index('payment_events_occurred_at_idx').on(table.occurredAt),
  }),
);

export const transactions = pgTable(
  'transactions',
  {
    id: serial('id').primaryKey(),
    paymentId: varchar('payment_id', { length: 128 })
      .notNull()
      .references(() => paymentIntents.paymentId, { onDelete: 'restrict' }),
    txId: varchar('tx_id', { length: 128 }).unique(),
    networkId: varchar('network_id', { length: 64 }).notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    confirmations: integer('confirmations').default(0),
    status: varchar('status', { length: 64 }).notNull().default('pending'),
    observedOutputs: jsonb('observed_outputs'),
    blockSlot: varchar('block_slot', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    txIdIdx: uniqueIndex('transactions_tx_id_idx').on(table.txId),
    paymentIdIdx: index('transactions_payment_id_idx').on(table.paymentId),
  }),
);

export const auditRecords = pgTable(
  'audit_records',
  {
    id: serial('id').primaryKey(),
    eventType: auditEventTypeEnum('event_type').notNull(),
    actor: varchar('actor', { length: 128 }),
    subjectType: varchar('subject_type', { length: 64 }),
    subjectId: varchar('subject_id', { length: 128 }),
    details: jsonb('details'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => ({
    eventTypeIdx: index('audit_records_event_type_idx').on(table.eventType),
    createdAtIdx: index('audit_records_created_at_idx').on(table.createdAt),
  }),
);

/* ---------------------------------------------------------------- */
/* Type exports                                                     */
/* ---------------------------------------------------------------- */

export type Merchant = typeof merchants.$inferSelect;
export type NewMerchant = typeof merchants.$inferInsert;

export type MerchantSigningKey = typeof merchantSigningKeys.$inferSelect;
export type NewMerchantSigningKey = typeof merchantSigningKeys.$inferInsert;

export type PaymentRequest = typeof paymentRequests.$inferSelect;
export type NewPaymentRequest = typeof paymentRequests.$inferInsert;

export type UploadMetadata = typeof uploadMetadata.$inferSelect;
export type NewUploadMetadata = typeof uploadMetadata.$inferInsert;

export type SpendingMandate = typeof spendingMandates.$inferSelect;
export type NewSpendingMandate = typeof spendingMandates.$inferInsert;

export type PaymentIntent = typeof paymentIntents.$inferSelect;
export type NewPaymentIntent = typeof paymentIntents.$inferInsert;

export type PaymentEvent = typeof paymentEvents.$inferSelect;
export type NewPaymentEvent = typeof paymentEvents.$inferInsert;

export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;

export type AuditRecord = typeof auditRecords.$inferSelect;
export type NewAuditRecord = typeof auditRecords.$inferInsert;

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;

export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;

export type Verification = typeof verifications.$inferSelect;
export type NewVerification = typeof verifications.$inferInsert;

export type Invoice = typeof invoices.$inferSelect;
export type NewInvoice = typeof invoices.$inferInsert;

/* ---------------------------------------------------------------- */
/* Identity tables (users, sessions, accounts, verifications)       */
/* ---------------------------------------------------------------- */

export const users = pgTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
});

export const accounts = pgTable('accounts', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const verifications = pgTable('verifications', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/* ---------------------------------------------------------------- */
/* Private invoice drafts                                           */
/* ---------------------------------------------------------------- */

export const invoices = pgTable('invoices', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: text('amount').notNull(),
  currency: varchar('currency', { length: 10 }).notNull().default('USD'),
  note: varchar('note', { length: 120 }),
  status: varchar('status', { length: 16 }).notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('invoices_user_id_created_at_idx').on(table.userId, table.createdAt.desc())]);

export const schema = {
  merchants,
  merchantSigningKeys,
  paymentRequests,
  uploadMetadata,
  spendingMandates,
  paymentIntents,
  paymentEvents,
  transactions,
  auditRecords,
  users,
  sessions,
  accounts,
  verifications,
  invoices,
};
