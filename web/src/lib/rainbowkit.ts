import { http, createConfig, type Config } from "wagmi";
import { aevumTestnet } from "@lenspay/aevum";

export function createRainbowKitConfig(): Config {
  return createConfig({
    chains: [aevumTestnet],
    transports: {
      [aevumTestnet.id]: http("https://rpc-test.qday.info"),
    },
    ssr: true,
  }) as unknown as Config;
}
