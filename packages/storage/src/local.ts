/**
 * @lenspay/storage
 * Local filesystem storage adapter for development/demo.
 *
 * Uploaded invoices are stored under PRIVATE_UPLOAD_DIR (default .local-data/uploads),
 * never exposed through a public static directory. Storage keys are random server-generated
 * identifiers, never the original filename.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

export interface LocalStorageConfig {
  uploadDir: string;
}

export class LocalStorageAdapter {
  private uploadDir: string;

  constructor(config: LocalStorageConfig) {
    this.uploadDir = config.uploadDir;
    fs.mkdirSync(this.uploadDir, { recursive: true });
  }

  async put(key: string, data: Buffer | Blob): Promise<{ key: string; size: number }> {
    const buffer = data instanceof Buffer ? data : Buffer.from(await (data as Blob).arrayBuffer());
    const fullPath = path.join(this.uploadDir, key);
    // Prevent path traversal: key must not contain '..' or absolute paths
    if (key.includes('..') || path.isAbsolute(key)) {
      throw new Error('Invalid storage key');
    }
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, buffer);
    return { key, size: buffer.length };
  }

  async get(key: string): Promise<Buffer | null> {
    const fullPath = path.join(this.uploadDir, key);
    if (key.includes('..') || path.isAbsolute(key)) {
      return null;
    }
    try {
      return fs.readFileSync(fullPath);
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    const fullPath = path.join(this.uploadDir, key);
    if (key.includes('..') || path.isAbsolute(key)) {
      return;
    }
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // Ignore missing file
    }
  }

  /** Generate a random, server-controlled storage key. */
  static generateKey(originalFilename?: string): string {
    const bytes = crypto.randomBytes(16).toString('hex');
    const ext = originalFilename && /\.[a-zA-Z0-9]+$/.test(originalFilename)
      ? path.extname(originalFilename).toLowerCase()
      : '';
    return `uploads/${bytes}${ext}`;
  }
}
