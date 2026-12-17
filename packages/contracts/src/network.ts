import { z } from 'zod';

export const NetworkIdSchema = z.enum(['cardano:preprod', 'cardano:mainnet', 'cardano:local-devnet']);
export type NetworkId = z.infer<typeof NetworkIdSchema>;

export interface NetworkConfig {
  id: NetworkId;
  name: string;
  explorerBaseUrl?: string;
  /** Cardano network magic number (e.g. 2 for Preprod, 1 for Mainnet). */
  networkMagic?: number;
  /** Whether this is a test network. */
  testnet?: boolean;
}
