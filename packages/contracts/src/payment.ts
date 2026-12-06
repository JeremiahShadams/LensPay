import { z } from 'zod';

export const PaymentStateSchema = z.enum([
  'CREATED', 'CAPTURED', 'EXTRACTED', 'VERIFIED', 'PROPOSED', 'AWAITING_AUTHORIZATION',
  'AUTHORIZED', 'SUBMITTED', 'CONFIRMING', 'SETTLED',
  'REJECTED', 'EXPIRED', 'CANCELLED', 'FAILED', 'REQUIRES_REVIEW', 'RECONCILIATION_REQUIRED',
]);
export type PaymentState = z.infer<typeof PaymentStateSchema>;

export interface PaymentIntent {
  paymentId: string;
  requestId: string;
  userId: string;
  state: PaymentState;
  amountBaseUnits: string;
  asset: {
    policyId: string;
    assetNameHex: string;
    decimals: number;
  };
  recipient: string;
  networkId: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
}
