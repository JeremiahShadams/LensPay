import { http, createConfig, type Config } from "wagmi";
import { aevumTestnet } from "@lenspay/aevum";
import { getDefaultWallets } from "./rainbowkit";

const { wallets } = getDefaultWallets({
  appName: "LensPay",
  projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID || "demo",
});

export function createWagmiConfig(): Config {
  return createConfig({
    chains: [aevumTestnet],
    transports: {
      [aevumTestnet.id]: http("https://rpc-test.qday.info"),
    },
    wallets,
    ssr: true,
  } as unknown as Config);
}
