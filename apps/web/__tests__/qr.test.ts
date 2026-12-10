import { describe, it, expect } from 'vitest';
import { parseLensPayQR } from '@/lib/qr';

describe('parseLensPayQR', () => {
  it('accepts an https LensPay pay URL', () => {
    const result = parseLensPayQR('https://lenspay.app/pay/prq_demo_123');
    expect(result).not.toBeNull();
    expect(result!.scheme).toBe('https');
    expect(result!.requestId).toBe('prq_demo_123');
    expect(result!.raw).toBe('https://lenspay.app/pay/prq_demo_123');
  });

  it('accepts an https LensPay payment URL', () => {
    const result = parseLensPayQR('https://lenspay.app/payment/prq_demo_456');
    expect(result).not.toBeNull();
    expect(result!.requestId).toBe('prq_demo_456');
  });

  it('accepts a lenspay:// deeplink', () => {
    const result = parseLensPayQR('lenspay://pay/prq_demo_789');
    expect(result).not.toBeNull();
    expect(result!.scheme).toBe('deeplink');
    expect(result!.requestId).toBe('prq_demo_789');
  });

  it('rejects an unknown https domain', () => {
    expect(parseLensPayQR('https://evil.com/pay/prq_123')).toBeNull();
  });

  it('rejects an unknown scheme', () => {
    expect(parseLensPayQR('ftp://lenspay.app/pay/prq_123')).toBeNull();
  });

  it('rejects an https path without request id', () => {
    expect(parseLensPayQR('https://lenspay.app/pay/')).toBeNull();
    expect(parseLensPayQR('https://lenspay.app/')).toBeNull();
  });

  it('rejects oversized payloads', () => {
    const oversized = 'https://lenspay.app/pay/' + 'a'.repeat(5000);
    expect(parseLensPayQR(oversized)).toBeNull();
  });

  it('rejects empty input', () => {
    expect(parseLensPayQR('')).toBeNull();
  });
});
