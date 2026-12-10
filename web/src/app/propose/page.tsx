"use client";

import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { Address, parseAbi } from "viem";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { lensPayInvoiceCheckoutAbi, TUSD8_ADDRESS } from "@lenspay/aevum";
import { baseUnitsToDisplay } from "@/lib/eip712";
import { defaultPolicy, evaluatePaymentPolicy } from "@/lib/policy";

export default function PaymentProposal() {
  const [invoiceId, setInvoiceId] = useState<string>("");
  const { address } = useAccount();
  const [policyDecision, setPolicyDecision] = useState<{ decision: string; reasonCode: string; reasonMessage: string } | null>(null);

  const [query] = useReadContract({
    address: process.env.NEXT_PUBLIC_CHECKOUT_AEVUM as Address,
    abi: lensPayInvoiceCheckoutAbi,
    functionName: "quoteOf",
    args: invoiceId ? [invoiceId] : undefined,
    enabled: Boolean(invoiceId),
  });

  const [isPaid] = useReadContract({
    address: process.env.NEXT_PUBLIC_CHECKOUT_AEVUM as Address,
    abi: lensPayInvoiceCheckoutAbi,
    functionName: "isPaid",
    args: invoiceId ? [invoiceId] : undefined,
    enabled: Boolean(invoiceId),
  });

  const [writeContract, { isPending: isWriting }] = useWriteContract();
  const [, { isLoading: isConfirming }] = useWaitForTransactionReceipt();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("invoiceId");
      if (id && !invoiceId) setInvoiceId(id);
    }
  }, [invoiceId]);

  useEffect(() => {
    const quote = query.data as any;
    if (quote && quote.invoiceId && address) {
      const policy = defaultPolicy();
      policy.allowedMerchants = [quote.merchant as Address];
      const result = evaluatePaymentPolicy(
        { amount: quote.amount.toString(), token: quote.token, merchant: quote.merchant },
        policy,
        44005,
        Math.floor(Date.now() / 1000)
      );
      setPolicyDecision(result);
    }
  }, [query.data, address, invoiceId]);

  const quote = query.data as any;
  const isLoading = query.isLoading || isPaid.isLoading;

  if (!invoiceId) {
    return (
      <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a] flex items-center justify-center p-6">
        <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200 w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Payment Proposal</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">No invoice selected.</p>
          </CardContent>
          <CardFooter>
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a] flex items-center justify-center p-6">
        <div className="text-center py-20">
          <p className="text-gray-600">Loading invoice...</p>
        </div>
      </div>
    );
  }

  if (!quote || !quote.invoiceId) {
    return (
      <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a] flex items-center justify-center p-6">
        <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200 w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Invoice Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-600">The invoice could not be found on-chain.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isPaid) {
    return (
      <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a] flex items-center justify-center p-6">
        <Card className="rounded-2xl bg-amber-50 p-8 shadow-sm border border-amber-200 w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-amber-700">Already Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-amber-700">This invoice has already been settled.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const canPropose = policyDecision?.decision === "ALLOW" && !!address;

  return (
    <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a]">
      <header className="px-6 py-4">
        <h1 className="text-2xl font-bold">Payment Proposal</h1>
        <p className="text-sm text-gray-600">
          Review the payment details before authorizing with your wallet.
        </p>
      </header>

      <main className="max-w-xl mx-auto px-6 py-6">
        <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Invoice Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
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
                <label className="block text-xs font-medium text-gray-500">Amount</label>
                <p className="text-xl font-bold text-[#16a34a]">
                  {baseUnitsToDisplay(quote.amount.toString(), 6)} tUSD8
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Network</label>
                <p className="text-sm text-gray-700">Aevum Testnet (44005)</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Token</label>
                <p className="text-sm font-mono text-gray-700 break-all">{quote.token}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Payer</label>
                <p className="text-sm font-mono text-gray-700 break-all">{address || "Connect wallet"}</p>
              </div>
            </div>

            <div className="bg-[#f0fdf4] border border-[#16a34a]/20 rounded-lg p-4 mt-4">
              <h3 className="text-sm font-semibold text-[#16a34a] mb-1">Policy Decision</h3>
              <p className="text-sm text-[#16a34a]">
                {policyDecision?.reasonCode === "OK"
                  ? "✓ ALLOW — Payment passes all policy checks"
                  : `✗ DENY — ${policyDecision?.reasonMessage}`}
              </p>
              {policyDecision && policyDecision.reasonCode !== "OK" && (
                <p className="text-xs text-[#16a34a] mt-1">{policyDecision.reasonMessage}</p>
              )}
            </div>

            {canPropose ? (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
                <h3 className="text-sm font-semibold text-blue-700 mb-1">Next Step</h3>
                <p className="text-sm text-blue-700">
                  Click "Authorize Payment" to submit the transaction from your wallet.
                </p>
              </div>
            ) : (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mt-4">
                <h3 className="text-sm font-semibold text-red-700 mb-1">Payment Blocked</h3>
                <p className="text-sm text-red-700">
                  {policyDecision?.reasonMessage || "Unable to proceed — check wallet connection and policy."}
                </p>
              </div>
            )}
          </CardContent>
          <CardFooter>
            {canPropose ? (
              <Button
                onClick={() => {
                  writeContract({
                    address: process.env.NEXT_PUBLIC_CHECKOUT_AEVUM as Address,
                    abi: lensPayInvoiceCheckoutAbi,
                    functionName: "pay",
                    args: [
                      quote.invoiceId,
                      address,
                      quote.amount,
                      0,
                      "0x0000000000000000000000000000000000000000000000000000000000000000",
                      "0x0000000000000000000000000000000000000000000000000000000000000000",
                    ],
                  });
                  window.location.href = `/receipt?invoiceId=${invoiceId}&status=submitted`;
                }}
                disabled={isWriting || isConfirming}
                className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white px-8 py-4 rounded-xl font-semibold"
              >
                {isWriting || isConfirming ? "Processing..." : "Authorize Payment"}
              </Button>
            ) : (
              <Button disabled className="w-full bg-gray-300 text-gray-500 px-8 py-4 rounded-xl font-semibold">
                Cannot Proceed
              </Button>
            )}
          </CardFooter>
        </Card>
      </main>
    </div>
  );
}
