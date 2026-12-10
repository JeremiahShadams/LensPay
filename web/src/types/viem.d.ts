declare module "viem" {
  export type Address = `0x${string}`;
  export type Hex = `0x${string}`;
  export type Chain = {
    id: number;
    name: string;
    nativeCurrency: { name: string; symbol: string; decimals: number };
    rpcUrls: { default: { http: string[] } };
    testnet?: boolean;
  };
  export type Transport<T extends string = string> = any;
  export type CreateConfigParameters<
    TChains extends readonly any[],
    TTransports extends any,
    TConnectors extends readonly any[]
  > = any;
  export function http(url?: string): any;
  export function defineChain(config: any): Chain;
  export function createConfig<T extends any>(config: T): any;
  export function parseAbi(abi: any[]): any;
  export function parseEther(value: string | bigint): bigint;
  export function encodeAbiParameters(types: any[], values: any[]): Hex;
  export function formatUnits(value: bigint | string, decimals?: number): string;
  export function parseUnits(value: string | bigint, decimals?: number): bigint;
  export function isHash(value: string): boolean;
  export function isHex(value: string): boolean;
  export function parseEventLogs({ logs }: { logs: any[] }): any[];
  export function getAbiItem(abi: any[], item: any): any;
  export type PublicClient = any;
  export type Hash = Hex;
  export function createPublicClient(config: any): PublicClient;
  export function createWalletClient(config: any): any;
  export function parseSignature(signature: Hex): { v: number; r: Hex; s: Hex };
  export class BaseError extends Error {
    walk<T>(fn: (e: unknown) => boolean): T | undefined;
    shortMessage: string;
    cause: unknown;
  }
  export class ContractFunctionRevertedError extends BaseError {
    data: { errorName?: string; reason?: string } | undefined;
    reason: string;
    errorName: string;
  }
  export class UserRejectedRequestError extends Error {}
  export function isAddress(value: string): value is Address;
  export function keccak256(value: string | Uint8Array): Hex;
  export function toHex(value: Uint8Array | number | bigint): Hex;
}
