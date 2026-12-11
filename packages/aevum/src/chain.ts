import { defineChain } from "viem";

/**
 * QDay Aevum testnet.
 *
 * Things that differ from Ethereum and will bite you:
 *  - EVM is Shanghai. Compile with evm_version = "shanghai" (no MCOPY / TSTORE / blobs).
 *  - eth_getLogs returns at most 1,000 blocks per call. Use getLogsChunked.
 *  - No WebSocket RPC. Poll over HTTPS.
 *  - Legacy (type 0) transactions are the safest choice for scripts.
 */
export const aevumTestnet = defineChain({
  id: 44005,
  name: "QDay Aevum Testnet",
  nativeCurrency: { name: "Test QDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc-test.qday.info"] },
  },
  blockExplorers: {
    default: { name: "Aevum Explorer", url: "https://explorer-test.qday.info" },
  },
  contracts: {
    multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" },
  },
  testnet: true,
});

/** Local anvil. Start it with `make anvil` (Shanghai hardfork). */
export const localAnvil = defineChain({
  id: 31337,
  name: "Local (anvil)",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
  testnet: true,
});

/**
 * Chain ID of `make fork`. The fork copies Aevum's state but runs under its own chain ID.
 */
export const AEVUM_FORK_CHAIN_ID = 440050;

/** `make fork`: a local copy of Aevum testnet on your machine. */
export const aevumFork = defineChain({
  ...aevumTestnet,
  id: AEVUM_FORK_CHAIN_ID,
  name: "Aevum fork (local)",
  rpcUrls: { default: { http: ["http://127.0.0.1:8555"] } },
  blockExplorers: undefined,
});

/** Largest block range a single eth_getLogs call may cover on Aevum. */
export const MAX_LOG_RANGE = 1000n;

/**
 * Reads logs in chunks of at most MAX_LOG_RANGE blocks, since Aevum's RPC
 * serves at most 1,000 blocks per eth_getLogs call.
 */
export async function getLogsChunked(
  client: any,
  params: {
    address: `0x${string}`;
    event: any;
    args?: any;
    fromBlock: bigint;
    toBlock: bigint;
    onProgress?: (done: bigint, total: bigint) => void;
  }
) {
  const { address, event, args, fromBlock, toBlock, onProgress } = params;
  const allLogs: any[] = [];
  let from = fromBlock;

  while (from <= toBlock) {
    const to = from + MAX_LOG_RANGE - 1n;
    const chunkTo = to > toBlock ? toBlock : to;
    const logs = await client.getLogs({
      address,
      event,
      args,
      fromBlock: from,
      toBlock: chunkTo,
    });
    allLogs.push(...logs);
    from = chunkTo + 1n;
    onProgress?.(from - fromBlock, toBlock - fromBlock + 1n);
  }

  return allLogs;
}

export const links = {
  explorer: "https://explorer-test.qday.info",
  faucetWeb: "https://faucet.qday.info/en",
  docs: "https://community.qday.io/guide/",
} as const;

export function txUrl(hash: string): string {
  return `${links.explorer}/tx/${hash}`;
}

export function addressUrl(address: string): string {
  return `${links.explorer}/address/${address}`;
}
