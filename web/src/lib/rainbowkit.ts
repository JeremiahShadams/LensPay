import { getDefaultWallets } from "@rainbow-me/rainbowkit";
import { http, createConfig, type Config } from "wagmi";
import { aevumTestnet } from "@lenspay/aevum";

const { wallets } = getDefaultWallets({
  appName: "LensPay",
  projectId: process.env.NEXT_PUBLIC_WC_PROJECT_ID || "demo",
});

export function createRainbowKitConfig(): Config {
  return createConfig({
    chains: [aevumTestnet],
    transports: {
      [aevumTestnet.id]: http("https://rpc-test.qday.info"),
    },
    wallets,
    ssr: true,
  } as unknown as Config);
}

export { getDefaultWallets };
