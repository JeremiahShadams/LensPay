"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import "@/app/globals.css";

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
          {children}
        </QueryClientProvider>
      </body>
    </html>
  );
}
