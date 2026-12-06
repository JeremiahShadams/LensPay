/**
 * Ed25519 signing and verification using Node's built-in crypto module.
 *
 * Demo/local keys only. Production merchant key custody requires a separate
 * security design (HSM/KMS, key rotation, revocation, threshold signing).
 */

import crypto from 'crypto';
import { canonicalize } from './canonical';

export type KeyPair = { publicKey: crypto.KeyObject; privateKey: crypto.KeyObject };

export function generateKeyPair(): KeyPair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  return { publicKey, privateKey };
}

export function exportPublicKeyPem(key: crypto.KeyObject): string {
  return key.export({ type: 'spki', format: 'pem' }) as string;
}

export function importPublicKeyPem(pem: string): crypto.KeyObject {
  return crypto.createPublicKey({ key: pem, format: 'pem', type: 'spki' });
}

function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) result[k] = stripUndefined(v);
    }
    return result;
  }
  return value;
}

export function signPayload(privateKey: crypto.KeyObject, payload: unknown): string {
  const data = Buffer.from(JSON.stringify(canonicalize(stripUndefined(payload))));
  const sig = crypto.sign(null, data, privateKey);
  return Buffer.from(sig).toString('base64');
}

export function verifyPayload(publicKey: crypto.KeyObject, payload: unknown, signatureBase64: string): boolean {
  try {
    const data = Buffer.from(JSON.stringify(canonicalize(stripUndefined(payload))));
    const signature = Buffer.from(signatureBase64, 'base64');
    return crypto.verify(null, data, publicKey, signature);
  } catch {
    return false;
  }
}
