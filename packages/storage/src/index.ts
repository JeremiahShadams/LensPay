/**
 * @lenspay/storage
 * Private object-storage interface and local adapter for LensPay.
 *
 * Uploaded invoices are stored privately, never exposed through a public static directory.
 */

export interface StorageAdapter {
  put(key: string, data: Buffer | Blob): Promise<{ key: string; size: number }>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}

export { LocalStorageAdapter } from './local';
