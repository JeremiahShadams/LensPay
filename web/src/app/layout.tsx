"use client";

import { useSession, type WagmiProviderConfig } from "wagmi";
import { createWagmiConfig } from "@/lib/wagmi";
import { createRainbowKitConfig, rainbowKitWallets } from "@/lib/rainbowkit";
import { RainbowKitProvider, theme } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import "@/app/globals.css";

const wagmiConfig = createWagmiConfig();
const rainbowKitConfig = createRainbowKitConfig();
const queryClient = new QueryClient();

export const metadata = {
  title: "LensPay — Camera-First Invoice Payments",
  description: "Scan a merchant QR, verify the signature, pay with tUSD8 on Aevum Testnet.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <html lang="en"><body>{children}</body></html>;
  }

  return (
    <html lang="en">
      <body className="antialiased">
        <QueryClientProvider client={queryClient}>
          <RainbowKitProvider
            wallets={rainbowKitWallets({ appName: "LensPay" })}
            projectId={process.env.NEXT_PUBLIC_WC_PROJECT_ID || "demo"}
            chains={[44005]}
            theme={theme}
          >
            {children}
          </RainbowKitProvider>
        </QueryClientProvider>
      </body>
    </html>
  );
}
