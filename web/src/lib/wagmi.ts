import { http, createConfig, type Config } from "wagmi";
import { aevumTestnet } from "@lenspay/aevum";
import { rainbowkit } from "./rainbowkit";

export function createWagmiConfig(): Config {
  return createConfig({
    chains: [aevumTestnet],
    transports: {
      [aevumTestnet.id]: http("https://rpc-test.qday.info"),
    },
    ssr: true,
  } as unknown as Config & { transports: Record<number, any> });
}
