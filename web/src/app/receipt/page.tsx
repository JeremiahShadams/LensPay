"use client";

import { useEffect, useState } from "react";
import { useReadContract, useAccount } from "wagmi";
import type { Address } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { lensPayInvoiceCheckoutAbi } from "@lenspay/aevum";
import { baseUnitsToDisplay } from "@/lib/eip712";

export default function ReceiptPage() {
  const [invoiceId, setInvoiceId] = useState<string>("");
  const [status, setStatus] = useState<string>("submitted");
  const { address } = useAccount();

  const query = useReadContract({
    address: process.env.NEXT_PUBLIC_CHECKOUT_AEVUM as Address,
    abi: lensPayInvoiceCheckoutAbi,
    functionName: "paymentOf",
    args: invoiceId ? [invoiceId] : undefined,
    enabled: Boolean(invoiceId),
  });

  const isPaid = useReadContract({
    address: process.env.NEXT_PUBLIC_CHECKOUT_AEVUM as Address,
    abi: lensPayInvoiceCheckoutAbi,
    functionName: "isPaid",
    args: invoiceId ? [invoiceId] : undefined,
    enabled: Boolean(invoiceId),
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("invoiceId");
      const st = params.get("status");
      if (id) setInvoiceId(id);
      if (st) setStatus(st);
    }
  }, []);

  const payment = query.data as any;
  const isLoading = query.isLoading || isPaid.isLoading;

  if (!invoiceId) {
    return (
      <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a] flex items-center justify-center p-6">
        <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200 w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Receipt</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">No payment data available.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a] flex items-center justify-center p-6">
        <div className="text-center py-20">
          <p className="text-gray-600">Verifying settlement on-chain...</p>
        </div>
      </div>
    );
  }

  const settled = isPaid || status === "settled";

  return (
    <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a]">
      <header className="px-6 py-4">
        <h1 className="text-2xl font-bold">Payment Receipt</h1>
        <p className="text-sm text-gray-600">
          Your payment has been verified on the Aevum Testnet.
        </p>
      </header>

      <main className="max-w-xl mx-auto px-6 py-6">
        <Card className={`rounded-2xl p-8 shadow-sm border ${settled ? "bg-[#f0fdf4] border-green-200" : "bg-white border-gray-200"}`}>
          <CardHeader>
            <CardTitle className={`text-xl font-semibold ${settled ? "text-green-700" : "text-gray-700"}`}>
              {settled ? "✓ Payment Settled" : "Payment Submitted"}
            </CardTitle>
            <CardDescription>
              Invoice {invoiceId} has been processed on Aevum Testnet.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500">Invoice ID</label>
                <p className="text-sm font-mono text-gray-700 break-all">{invoiceId}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Payer</label>
                <p className="text-sm font-mono text-gray-700 break-all">{payment?.payer || address || "—"}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Merchant</label>
                <p className="text-sm font-mono text-gray-700 break-all">{payment?.payer ? "Verified" : "—"}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Amount</label>
                <p className="text-sm font-bold text-[#16a34a]">
                  {payment?.amount ? baseUnitsToDisplay(payment.amount.toString(), 6) : "—"} tUSD8
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Token</label>
                <p className="text-sm font-mono text-gray-700 break-all">tUSD8</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Network</label>
                <p className="text-sm text-gray-700">Aevum Testnet (44005)</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Status</label>
                <p className={`text-sm font-medium ${settled ? "text-green-700" : "text-amber-700"}`}>
                  {settled ? "Settled" : "Submitted — Awaiting confirmation"}
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Settled At</label>
                <p className="text-sm text-gray-700">
                  {payment?.settledAt ? new Date(Number(payment.settledAt) * 1000).toLocaleString() : "—"}
                </p>
              </div>
            </div>

            {settled && (
              <div className="mt-4">
                <label className="block text-xs font-medium text-gray-500 mb-1">Explorer Link</label>
                <a
                  href={`https://explorer-test.qday.info/tx/pending`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#16a34a] underline"
                >
                  View on Aevum Explorer
                </a>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex gap-2">
            <Button
              onClick={() => {
                window.location.href = "/";
              }}
              className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white"
            >
              Back to Home
            </Button>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}
