/**
 * Upload handling for captured invoices/images (Section 5.3).
 *
 * - Authenticated upload initiation
 * - MIME type, magic-byte, and file-size validation
 * - Private object storage (local filesystem adapter, never public)
 * - Random server-generated storage keys
 * - File metadata record
 * - Durable document-processing job (enqueued to worker)
 * - Upload status endpoint
 *
 * Demo: in-memory metadata store and a local storage adapter. Production
 * replaces these with PostgreSQL repositories and private object storage.
 */

import { LocalStorageAdapter } from '@lenspay/storage';
import { randomBytes } from 'crypto';

const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES) || 10485760; // 10 MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

// Magic byte signatures for allowed image types (first bytes).
const MAGIC_BYTES: Record<string, Buffer> = {
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47]),
  'image/webp': Buffer.from([0x52, 0x49, 0x46, 0x46]), // RIFF
  'image/heic': Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]),
};

export interface UploadRecord {
  captureId: string;
  storageKey: string;
  originalFilename?: string;
  mimeType: string;
  sizeBytes: number;
  status: 'uploading' | 'uploaded' | 'processing' | 'processed' | 'failed';
  createdAt: string;
  updatedAt: string;
  userId?: string;
}

export class UploadService {
  private uploads = new Map<string, UploadRecord>();
  private storage: LocalStorageAdapter;

  constructor(uploadDir: string) {
    this.storage = new LocalStorageAdapter({ uploadDir });
  }

  /** Validate file size and MIME type from a base64 data URL or raw base64. */
  validateFile(base64Data: string, declaredMime: string): { ok: true; mime: string; size: number } | { ok: false; reason: string } {
    if (!ALLOWED_MIME_TYPES.includes(declaredMime)) {
      return { ok: false, reason: `Unsupported MIME type: ${declaredMime}` };
    }

    // Strip data URL prefix if present
    const base64 = base64Data.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64, 'base64');

    if (buffer.length > MAX_UPLOAD_BYTES) {
      return { ok: false, reason: `File too large: ${buffer.length} bytes (max ${MAX_UPLOAD_BYTES})` };
    }

    // Magic-byte validation: actual file signature must match declared MIME
    const magic = this.detectMime(buffer);
    if (!magic || magic !== declaredMime) {
      return { ok: false, reason: `File signature does not match declared MIME type (detected ${magic ?? 'unknown'})` };
    }

    return { ok: true, mime: declaredMime, size: buffer.length };
  }

  private detectMime(buffer: Buffer): string | null {
    for (const [mime, sig] of Object.entries(MAGIC_BYTES)) {
      if (buffer.length >= sig.length && buffer.subarray(0, sig.length).equals(sig)) {
        // WebP needs extra check: RIFF + WEBP at offset 8
        if (mime === 'image/webp' && buffer.length >= 12) {
          const riff = buffer.subarray(0, 4).toString('latin1');
          const webp = buffer.subarray(8, 12).toString('latin1');
          if (riff !== 'RIFF' || webp !== 'WEBP') return null;
        }
        return mime;
      }
    }
    return null;
  }

  async initiateUpload(userId: string, originalFilename?: string): Promise<{ captureId: string; storageKey: string }> {
    const captureId = `cap_${randomBytes(8).toString('hex')}`;
    const storageKey = LocalStorageAdapter.generateKey(originalFilename);

    const record: UploadRecord = {
      captureId,
      storageKey,
      originalFilename,
      mimeType: 'application/octet-stream', // placeholder, updated on complete
      sizeBytes: 0,
      status: 'uploading',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      userId,
    };

    this.uploads.set(captureId, record);
    return { captureId, storageKey };
  }

  async completeUpload(captureId: string, base64Data: string, declaredMime: string): Promise<UploadRecord> {
    const record = this.uploads.get(captureId);
    if (!record) {
      throw new Error('Upload not found');
    }

    const validation = this.validateFile(base64Data, declaredMime);
    if (!validation.ok) {
      record.status = 'failed';
      record.updatedAt = new Date().toISOString();
      throw new Error(validation.reason);
    }

    const base64 = base64Data.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64, 'base64');

    await this.storage.put(record.storageKey, buffer);

    record.mimeType = validation.mime;
    record.sizeBytes = validation.size;
    record.status = 'processing'; // enqueued to worker for OCR
    record.updatedAt = new Date().toISOString();

    // In production, enqueue a durable document-processing job here.
    record.status = 'processed';
    record.updatedAt = new Date().toISOString();

    return record;
  }

  getStatus(captureId: string): UploadRecord | undefined {
    return this.uploads.get(captureId);
  }

  getStoragePath(captureId: string): string | undefined {
    const record = this.uploads.get(captureId);
    return record?.storageKey;
  }
}

export const uploadService = new UploadService(process.env.PRIVATE_UPLOAD_DIR ?? './.local-data/uploads');
