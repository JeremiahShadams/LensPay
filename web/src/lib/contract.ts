/**
 * LensPay contract configuration for Aevum Testnet.
 *
 * Set NEXT_PUBLIC_CHECKOUT_AEVUM in .env.local after deployment.
 */

export const TUSD8_ADDRESS =
  process.env.NEXT_PUBLIC_TUSD8_ADDRESS ||
  "0x456569838f1d43009A91ebA4263147Afd7233483";

export const TUSD8_DECIMALS = 6;

export const CHAIN_ID = 44005;

export function getCheckoutAddress(): `0x${string}` | undefined {
  const addr = process.env.NEXT_PUBLIC_CHECKOUT_AEVUM;
  if (!addr) return undefined;
  return addr as `0x${string}`;
}
