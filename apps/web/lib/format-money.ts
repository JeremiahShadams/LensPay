/**
 * Convert an integer base-unit amount to a decimal string for display.
 * Never uses JavaScript floating-point arithmetic for money (AGENTS.md §8).
 */
export function formatMoney(baseUnits: string, decimals: number): string {
  const neg = baseUnits.startsWith('-');
  const digits = neg ? baseUnits.slice(1) : baseUnits;
  const padded = digits.padStart(decimals + 1, '0');
  const int = padded.slice(0, padded.length - decimals) || '0';
  const frac = padded.slice(padded.length - decimals).replace(/0+$/, '');
  return `${neg ? '-' : ''}${int}${frac ? '.' + frac : ''}`;
}
