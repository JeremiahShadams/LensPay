import { z } from 'zod';

export const AssetIdSchema = z.object({
  network: z.string(),
  policyId: z.string().min(1),
  assetNameHex: z.string().min(1),
  decimals: z.number().int().nonnegative().max(18),
});
export type AssetId = z.infer<typeof AssetIdSchema>;

export interface AssetConfig extends AssetId {
  ticker: string;
  displayName: string;
  sourceOfVerification: string;
  verificationDate: string;
}
