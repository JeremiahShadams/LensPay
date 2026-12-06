import { z } from 'zod';

export const NetworkIdSchema = z.enum(['cardano:preprod', 'cardano:mainnet', 'cardano:local-devnet']);
export type NetworkId = z.infer<typeof NetworkIdSchema>;

export interface NetworkConfig {
  id: NetworkId;
  name: string;
  explorerBaseUrl?: string;
}
