/**
 * QR decoding for LensPay.
 *
 * Safety rules (AGENTS.md Section 2 / computer-vision skill):
 * - The decoder returns raw content only. It must NOT navigate to arbitrary links
 *   automatically or execute payment actions.
 * - Parse only explicitly supported LensPay payment-reference formats; reject
 *   unknown schemes/domains and oversized payloads.
 * - A QR payload is untrusted until its contents and signature/request reference
 *   are verified server-side.
 */

export interface QRResult {
  raw: string;
  requestId?: string; // opaque LensPay payment request ID extracted from URL
  scheme: 'https' | 'deeplink' | 'unknown';
}

const MAX_QR_BYTES = 4096;

/**
 * Supported LensPay URL patterns:
 *  - https://lenspay.app/pay/<requestId>
 *  - https://lenspay.app/payment/<requestId>
 *  - lenspay://pay/<requestId>
 *  - lenspay://payment/<requestId>
 */
const HTTPS_PAY_PATTERN = /^https:\/\/lenspay\.app\/(?:pay|payment)\/([A-Za-z0-9_-]+)$/;
const DEEPLINK_PAY_PATTERN = /^lenspay:\/\/(?:pay|payment)\/([A-Za-z0-9_-]+)$/;

export function parseLensPayQR(raw: string): QRResult | null {
  if (new TextEncoder().encode(raw).length > MAX_QR_BYTES) {
    return null;
  }

  const httpsMatch = raw.match(HTTPS_PAY_PATTERN);
  if (httpsMatch) {
    return { raw, requestId: httpsMatch[1], scheme: 'https' };
  }

  const deeplinkMatch = raw.match(DEEPLINK_PAY_PATTERN);
  if (deeplinkMatch) {
    return { raw, requestId: deeplinkMatch[1], scheme: 'deeplink' };
  }

  // Unknown scheme/domain — reject, do not execute
  return null;
}

export async function decodeQRFromFile(file: File): Promise<string | null> {
  // Browser-based QR decode; kept behind this interface so it can be swapped.
  const { BrowserQRCodeReader } = await import('@zxing/browser');
  const reader = new BrowserQRCodeReader();
  try {
    const url = URL.createObjectURL(file);
    const result = await reader.decodeFromImageUrl(url);
    URL.revokeObjectURL(url);
    return result.getText();
  } catch {
    return null;
  }
}
