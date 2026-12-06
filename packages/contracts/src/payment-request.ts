import { z } from 'zod';

export const SignedPaymentRequestSchema = z.object({
  schemaVersion: z.number().int().nonnegative(),
  requestId: z.string().min(1),
  merchantId: z.string().min(1),
  invoiceRef: z.string().min(1),
  networkId: z.string().min(1),
  asset: z.object({
    policyId: z.string().min(1),
    assetNameHex: z.string().min(1),
    decimals: z.number().int().nonnegative(),
  }),
  amountBaseUnits: z.string().refine((val) => /^\d+$/.test(val), 'amountBaseUnits must be a non-negative integer string'),
  recipient: z.string().min(1),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  nonce: z.string().min(1),
  merchantKeyId: z.string().min(1),
  signature: z.string().min(1),
});
export type SignedPaymentRequest = z.infer<typeof SignedPaymentRequestSchema>;

export interface VerifiedPaymentRequest extends SignedPaymentRequest {
  verifiedAt: string;
  verifiedBy: string;
  keyIdUsed: string;
}
