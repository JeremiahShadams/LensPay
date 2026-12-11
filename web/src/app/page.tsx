"use client";

import { useState } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { injected } from "wagmi/connectors";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

const injectedConnector = injected();

export default function Home() {
  const { address, isConnected, chainId } = useAccount();
  const { connectAsync } = useConnect();
  const { disconnect } = useDisconnect();
  const [error, setError] = useState<string | null>(null);

  if (isConnected && chainId !== 44005) {
    return (
      <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a] flex items-center justify-center p-6">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center">Wrong Network</CardTitle>
            <CardDescription>
              Please switch your wallet to Aevum Testnet (chain ID 44005).
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex justify-center">
            <Button
              onClick={() => {
                connectAsync({ connector: injectedConnector, chainId: 44005 }).catch(() => {
                  setError("Failed to switch network");
                });
              }}
              variant="destructive"
            >
              Switch to Aevum Testnet
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a]">
      <header className="px-6 py-8">
        <h1 className="text-4xl font-bold tracking-tight">LensPay</h1>
        <p className="text-gray-600 mt-2 max-w-md">
          Camera-first visual invoice payments. Scan a merchant QR code or photograph
          an invoice to verify, approve, and settle a stablecoin payment on Aevum Testnet.
        </p>
      </header>

      <main className="max-w-xl mx-auto px-6 py-12">
        {!isConnected ? (
          <Card className="rounded-3xl bg-white p-10 shadow-sm border border-gray-200">
            <CardHeader>
              <CardTitle className="text-2xl font-semibold mb-4">Connect Wallet</CardTitle>
              <CardDescription>
                Connect your wallet to Aevum Testnet to create or pay invoices.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => {
                  setError(null);
                  connectAsync({ connector: injectedConnector, chainId: 44005 }).catch(() => {
                    setError("Failed to connect wallet");
                  });
                }}
                className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white px-8 py-4 rounded-2xl font-semibold"
              >
                Connect to Aevum Testnet
              </Button>
              {error && <p className="text-red-600 mt-4">{error}</p>}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="rounded-3xl bg-white p-10 shadow-sm border border-gray-200">
              <CardHeader>
                <CardTitle className="text-2xl font-semibold">Connected</CardTitle>
                <CardDescription>
                  Address: {address}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p>Your wallet is connected to Aevum Testnet.</p>
              </CardContent>
              <CardFooter>
                <Button onClick={() => disconnect()} variant="outline">
                  Disconnect
                </Button>
              </CardFooter>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="rounded-3xl bg-white p-10 shadow-sm border border-gray-200">
                <CardHeader>
                  <CardTitle className="text-2xl font-semibold">Create Invoice</CardTitle>
                  <CardDescription>
                    Merchant: create a signed invoice and generate a QR code.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p>Create an invoice, sign it with your wallet, and generate a QR code for customers to scan.</p>
                </CardContent>
                <CardFooter>
                  <Button asChild>
                    <a href="/create" className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white px-8 py-4 rounded-2xl font-semibold text-center">
                      Create Invoice
                    </a>
                  </Button>
                </CardFooter>
              </Card>

              <Card className="rounded-3xl bg-white p-10 shadow-sm border border-gray-200">
                <CardHeader>
                  <CardTitle className="text-2xl font-semibold">Scan Invoice</CardTitle>
                  <CardDescription>
                    Customer: scan a merchant QR code to pay.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p>Scan a merchant's QR code, verify the invoice, and authorize payment with tUSD8.</p>
                </CardContent>
                <CardFooter>
                  <Button asChild>
                    <a href="/scan" className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white px-8 py-4 rounded-2xl font-semibold text-center">
                      Scan Invoice
                    </a>
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
