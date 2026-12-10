"use client";

import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseAbi, Address } from "viem";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { lensPayInvoiceCheckoutAbi, TUSD8_ADDRESS } from "@lenspay/aevum";
import { baseUnitsToDisplay } from "@/lib/eip712";

export default function VerifyInvoice() {
  const [invoiceId, setInvoiceId] = useState<string>("");
  const [scanData, setScanData] = useState<any>(null);
  const { address } = useAccount();

  const [query] = useReadContract({
    address: process.env.NEXT_PUBLIC_CHECKOUT_AEVUM as Address,
    abi: lensPayInvoiceCheckoutAbi,
    functionName: "quoteOf",
    args: invoiceId ? [invoiceId] : undefined,
    enabled: Boolean(invoiceId),
  });

  const [isPaid, { refetch: refetchPaid }] = useReadContract({
    address: process.env.NEXT_PUBLIC_CHECKOUT_AEVUM as Address,
    abi: lensPayInvoiceCheckoutAbi,
    functionName: "isPaid",
    args: invoiceId ? [invoiceId] : undefined,
    enabled: Boolean(invoiceId),
  });

  useEffect(() => {
    // Check for invoiceId from URL query param (scanned QR)
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("invoiceId");
      if (id && !invoiceId) {
        setInvoiceId(id);
      }
    }
  }, [invoiceId]);

  useEffect(() => {
    if (scanData) {
      setInvoiceId(scanData.quote.invoiceId);
    }
  }, [scanData]);

  if (!invoiceId) {
    return (
      <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a] flex items-center justify-center p-6">
        <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200 w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Verify Invoice</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">
              Scan a QR code first, or enter an invoice ID manually.
            </p>
          </CardContent>
          <CardFooter className="flex gap-2">
            <Button asChild>
              <a href="/scan" className="flex-1 bg-[#16a34a] hover:bg-[#15803d] text-white text-center">
                Scan QR
              </a>
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const quote = query.data as any;
  const isLoading = query.isLoading || isPaid.isLoading;

  return (
    <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a]">
      <header className="px-6 py-4">
        <h1 className="text-2xl font-bold">Verify Invoice</h1>
        <p className="text-sm text-gray-600">
          Verify the merchant signature and invoice details before payment.
        </p>
      </header>

      <main className="max-w-xl mx-auto px-6 py-6">
        {isLoading ? (
          <div className="text-center py-20">
            <p className="text-gray-600">Verifying on-chain...</p>
          </div>
        ) : (
          <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200">
            <CardHeader>
              <CardTitle className="text-xl font-semibold">Invoice Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {quote && quote.invoiceId && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-500">Invoice ID</label>
                      <p className="text-sm font-mono text-gray-700 break-all">{quote.invoiceId}</p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500">Merchant</label>
                      <p className="text-sm font-mono text-gray-700 break-all">{quote.merchant}</p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500">Signer</label>
                      <p className="text-sm font-mono text-gray-700 break-all">{quote.signer}</p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500">Token</label>
                      <p className="text-sm font-mono text-gray-700 break-all">{quote.token}</p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500">Amount</label>
                      <p className="text-sm font-medium text-gray-700">
                        {baseUnitsToDisplay(quote.amount.toString(), 6)} tUSD8
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500">Expires</label>
                      <p className="text-sm text-gray-700">
                        {new Date(Number(quote.expiration) * 1000).toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500">Payer</label>
                      <p className="text-sm font-mono text-gray-700 break-all">{quote.payer}</p>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500">Status</label>
                      <p className={`text-sm font-medium ${isPaid ? "text-green-700" : "text-gray-700"}`}>
                        {isPaid ? "Already Paid" : "Available"}
                      </p>
                    </div>
                  </div>

                  {isPaid && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mt-4">
                      <p className="text-sm text-amber-700">
                        ⚠ This invoice has already been paid and cannot be used again.
                      </p>
                    </div>
                  )}

                  {!isPaid && (
                    <CardFooter className="flex gap-2">
                      <Button
                        onClick={() => {
                          window.location.href = `/propose?invoiceId=${invoiceId}`;
                        }}
                        disabled={isPaid}
                        className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white px-8 py-4 rounded-xl font-semibold"
                      >
                        Proceed to Payment
                      </Button>
                    </CardFooter>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
