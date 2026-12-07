CREATE TYPE "public"."audit_event_type" AS ENUM('merchant_created', 'key_registered', 'key_revoked', 'payment_request_verified', 'payment_request_rejected', 'payment_intent_created', 'policy_evaluated', 'wallet_authorized', 'transaction_submitted', 'transaction_confirmed', 'transaction_settled', 'transaction_failed', 'replay_detected', 'policy_denied');--> statement-breakpoint
CREATE TYPE "public"."key_status" AS ENUM('active', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."mandate_status" AS ENUM('active', 'revoked', 'expired');--> statement-breakpoint
CREATE TYPE "public"."merchant_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."merchant_verification_status" AS ENUM('unverified', 'verified');--> statement-breakpoint
CREATE TYPE "public"."payment_state" AS ENUM('CREATED', 'CAPTURED', 'EXTRACTED', 'VERIFIED', 'PROPOSED', 'AWAITING_AUTHORIZATION', 'AUTHORIZED', 'SUBMITTED', 'CONFIRMING', 'SETTLED', 'REJECTED', 'EXPIRED', 'CANCELLED', 'FAILED', 'REQUIRES_REVIEW', 'RECONCILIATION_REQUIRED');--> statement-breakpoint
CREATE TYPE "public"."upload_status" AS ENUM('uploading', 'uploaded', 'processing', 'processed', 'failed');--> statement-breakpoint
CREATE TABLE "audit_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_type" "audit_event_type" NOT NULL,
	"actor" varchar(128),
	"subject_type" varchar(64),
	"subject_id" varchar(128),
	"details" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "merchant_signing_keys" (
	"id" serial PRIMARY KEY NOT NULL,
	"merchant_id" varchar(64) NOT NULL,
	"key_id" varchar(64) NOT NULL,
	"public_key_pem" text NOT NULL,
	"status" "key_status" DEFAULT 'active' NOT NULL,
	"valid_from" timestamp with time zone NOT NULL,
	"valid_to" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "merchants" (
	"id" serial PRIMARY KEY NOT NULL,
	"merchant_id" varchar(64) NOT NULL,
	"display_name" varchar(255) NOT NULL,
	"status" "merchant_status" DEFAULT 'active' NOT NULL,
	"verification_status" "merchant_verification_status" DEFAULT 'unverified' NOT NULL,
	"verification_evidence" text,
	"supported_networks" text[] DEFAULT '{}' NOT NULL,
	"supported_assets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merchants_merchant_id_unique" UNIQUE("merchant_id")
);
--> statement-breakpoint
CREATE TABLE "payment_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"payment_id" varchar(128) NOT NULL,
	"from_state" "payment_state",
	"to_state" "payment_state" NOT NULL,
	"event_type" text NOT NULL,
	"reason_code" varchar(64),
	"reason_message" text,
	"metadata" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_intents" (
	"id" serial PRIMARY KEY NOT NULL,
	"payment_id" varchar(128) NOT NULL,
	"request_id" varchar(128) NOT NULL,
	"user_id" varchar(128) NOT NULL,
	"state" "payment_state" DEFAULT 'CREATED' NOT NULL,
	"amount_base_units" text NOT NULL,
	"policy_id" varchar(128) NOT NULL,
	"asset_name_hex" varchar(128) NOT NULL,
	"decimals" integer NOT NULL,
	"recipient" text NOT NULL,
	"network_id" varchar(64) NOT NULL,
	"idempotency_key" varchar(128) NOT NULL,
	"mandate_id" varchar(128),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_intents_payment_id_unique" UNIQUE("payment_id"),
	CONSTRAINT "payment_intents_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "payment_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"request_id" varchar(128) NOT NULL,
	"merchant_id" varchar(64) NOT NULL,
	"invoice_ref" varchar(128) NOT NULL,
	"network_id" varchar(64) NOT NULL,
	"policy_id" varchar(128) NOT NULL,
	"asset_name_hex" varchar(128) NOT NULL,
	"decimals" integer NOT NULL,
	"amount_base_units" text NOT NULL,
	"recipient" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"nonce" varchar(128) NOT NULL,
	"merchant_key_id" varchar(64) NOT NULL,
	"signature" text NOT NULL,
	"verified_at" timestamp with time zone,
	"verified_by" varchar(128),
	"key_id_used" varchar(64),
	"created_at_app" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_requests_request_id_unique" UNIQUE("request_id"),
	CONSTRAINT "payment_requests_nonce_unique" UNIQUE("nonce")
);
--> statement-breakpoint
CREATE TABLE "spending_mandates" (
	"id" serial PRIMARY KEY NOT NULL,
	"mandate_id" varchar(128) NOT NULL,
	"merchant_id" varchar(64) NOT NULL,
	"user_id" varchar(128) NOT NULL,
	"status" "mandate_status" DEFAULT 'active' NOT NULL,
	"valid_from" timestamp with time zone NOT NULL,
	"valid_to" timestamp with time zone NOT NULL,
	"max_payment_base_units" text NOT NULL,
	"cumulative_budget_base_units" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "spending_mandates_mandate_id_unique" UNIQUE("mandate_id")
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"payment_id" varchar(128) NOT NULL,
	"tx_id" varchar(128),
	"network_id" varchar(64) NOT NULL,
	"submitted_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"confirmations" integer DEFAULT 0,
	"status" varchar(64) DEFAULT 'pending' NOT NULL,
	"observed_outputs" jsonb,
	"block_slot" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transactions_tx_id_unique" UNIQUE("tx_id")
);
--> statement-breakpoint
CREATE TABLE "upload_metadata" (
	"id" serial PRIMARY KEY NOT NULL,
	"capture_id" varchar(128) NOT NULL,
	"storage_key" text NOT NULL,
	"original_filename" varchar(255),
	"mime_type" varchar(100) NOT NULL,
	"size_bytes" integer NOT NULL,
	"status" "upload_status" DEFAULT 'uploading' NOT NULL,
	"user_id" varchar(128),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "upload_metadata_capture_id_unique" UNIQUE("capture_id")
);
--> statement-breakpoint
ALTER TABLE "merchant_signing_keys" ADD CONSTRAINT "merchant_signing_keys_merchant_id_merchants_merchant_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("merchant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_payment_id_payment_intents_payment_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payment_intents"("payment_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_request_id_payment_requests_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."payment_requests"("request_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_requests" ADD CONSTRAINT "payment_requests_merchant_id_merchants_merchant_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("merchant_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spending_mandates" ADD CONSTRAINT "spending_mandates_merchant_id_merchants_merchant_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("merchant_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_payment_id_payment_intents_payment_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payment_intents"("payment_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_records_event_type_idx" ON "audit_records" USING btree ("event_type");--> statement-breakpoint
CREATE INDEX "audit_records_created_at_idx" ON "audit_records" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "merchant_signing_keys_merchant_id_idx" ON "merchant_signing_keys" USING btree ("merchant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "merchant_signing_keys_key_id_idx" ON "merchant_signing_keys" USING btree ("key_id");--> statement-breakpoint
CREATE UNIQUE INDEX "merchant_signing_keys_merchant_key_idx" ON "merchant_signing_keys" USING btree ("merchant_id","key_id");--> statement-breakpoint
CREATE UNIQUE INDEX "merchants_merchant_id_idx" ON "merchants" USING btree ("merchant_id");--> statement-breakpoint
CREATE INDEX "payment_events_payment_id_idx" ON "payment_events" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "payment_events_occurred_at_idx" ON "payment_events" USING btree ("occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_intents_payment_id_idx" ON "payment_intents" USING btree ("payment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_intents_idempotency_key_idx" ON "payment_intents" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "payment_intents_request_id_idx" ON "payment_intents" USING btree ("request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_requests_request_id_idx" ON "payment_requests" USING btree ("request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_requests_nonce_idx" ON "payment_requests" USING btree ("nonce");--> statement-breakpoint
CREATE INDEX "payment_requests_merchant_id_idx" ON "payment_requests" USING btree ("merchant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "spending_mandates_mandate_id_idx" ON "spending_mandates" USING btree ("mandate_id");--> statement-breakpoint
CREATE INDEX "spending_mandates_merchant_user_idx" ON "spending_mandates" USING btree ("merchant_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transactions_tx_id_idx" ON "transactions" USING btree ("tx_id");--> statement-breakpoint
CREATE INDEX "transactions_payment_id_idx" ON "transactions" USING btree ("payment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "upload_metadata_capture_id_idx" ON "upload_metadata" USING btree ("capture_id");