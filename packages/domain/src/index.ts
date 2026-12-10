/**
 * @lenspay/domain
 * Pure domain types, policies and state transitions for LensPay.
 *
 * No Cardano SDK types leak into this layer. Chain-specific concerns live in
 * packages/cardano behind the ChainAdapter boundary.
 */

export * from './payment-state';
export * from './policy-engine';
