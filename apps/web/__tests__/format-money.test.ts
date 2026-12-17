import { describe, it, expect } from 'vitest';
import { formatMoney } from '@/lib/format-money';

describe('formatMoney', () => {
  it('converts base units to decimal with trailing zeros trimmed', () => {
    expect(formatMoney('12500000', 6)).toBe('12.5');
    expect(formatMoney('1000000', 6)).toBe('1');
    expect(formatMoney('5', 6)).toBe('0.000005');
    expect(formatMoney('0', 6)).toBe('0');
  });

  it('handles no decimals and whole amounts', () => {
    expect(formatMoney('123', 0)).toBe('123');
    expect(formatMoney('123456789', 2)).toBe('1234567.89');
  });

  it('does not use floating point for the result', () => {
    // 0.1 + 0.2 style issues must not appear
    expect(formatMoney('1100000', 6)).toBe('1.1');
    expect(formatMoney('1010000', 6)).toBe('1.01');
  });
});
