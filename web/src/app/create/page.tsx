"use client";

import { useState, useCallback } from "react";
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, encodeAbiParameters } from "viem";
import type { Address } from "viem";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { TUSD8_ADDRESS } from "@/lib/contract";
import { generateInvoiceId, generateNonce, amountToBaseUnits } from "@/lib/eip712";

export default function CreateInvoice() {
  const { address } = useAccount();
  const [invoiceRef, setInvoiceRef] = useState("");
  const [amount, setAmount] = useState("");
  const [expiryHours, setExpiryHours] = useState("24");
  const [payer, setPayer] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  [, { data: hash, isPending, error }] = useWriteContract();
  const [, { isLoading: isConfirming }] = useWaitForTransactionReceipt({ hash });

  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [signer, setSigner] = useState<Address | undefined>(address);

  const generateQuote = useCallback(async () => {
    if (!address) return;

    const id = generateInvoiceId();
    const nonce = generateNonce();
    const amountBaseUnits = amountToBaseUnits(amount, 6);
    const expiration = Math.floor(Date.now() / 1000) + parseInt(expiryHours) * 3600;

    setInvoiceId(id);

    // In production, the merchant wallet signs the EIP-712 quote here
    // For this MVP, we generate the quote data and display it
    // The actual signature would come from wallet_signTypedData

    const payload = JSON.stringify({
      type: "lenspay_invoice_v1",
      invoiceId: id,
      merchant: address,
      signer: signer || address,
      token: TUSD8_ADDRESS,
      amount: amountBaseUnits,
      expiration,
      payer: payer || "0x0000000000000000000000000000000000000000",
      nonce,
    });

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = 400;
          canvas.height = 400;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("No canvas context"));
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, 400, 400);
          ctx.drawImage(img, 0, 0, 400, 400);
          resolve(canvas.toDataURL());
        };
        img.onerror = reject;
        // Generate a simple QR-like data URL using the qrcode library would be ideal
        // For now, we display the payload as text and a placeholder
        resolve("data:image/svg+xml;base64," + btoa(`
          <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
            <rect width="100%" height="100%" fill="white"/>
            <path d="M20,20 h360 v360 h-360 Z" fill="none" stroke="black" stroke-width="2"/>
            <text x="200" y="200" font-family="Arial" font-size="16" text-anchor="middle" fill="#333">QR Code Placeholder</text>
            <text x="200" y="230" font-family="Arial" font-size="12" text-anchor="middle" fill="#666">${id.slice(0, 16)}...</text>
          </svg>
        `));
      });
      setQrDataUrl(dataUrl);
    } catch (e) {
      console.error("Failed to generate QR", e);
    }
  }, [address, amount, expiryHours, payer, signer]);

  return (
    <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a]">
      <header className="px-6 py-4">
        <h1 className="text-2xl font-bold">Create Invoice</h1>
        <p className="text-sm text-gray-600">
          Create a merchant-signed invoice. Your wallet will sign the EIP-712 quote.
        </p>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-6">
        <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200">
          <CardHeader>
            <CardTitle className="text-xl font-semibold">Invoice Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Invoice Reference
                </label>
                <input
                  type="text"
                  placeholder="e.g., INV-2026-001"
                  value={invoiceRef}
                  onChange={(e) => setInvoiceRef(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Amount (tUSD8)
                </label>
                <input
                  type="number"
                  step="0.000001"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Expiry (hours)
                </label>
                <input
                  type="number"
                  value={expiryHours}
                  onChange={(e) => setExpiryHours(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Expected Payer (optional)
                </label>
                <input
                  type="text"
                  placeholder="0x..."
                  value={payer}
                  onChange={(e) => setPayer(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex items-center gap-4 pt-4 border-t">
              <span className="text-sm text-gray-500">Connected:</span>
              <code className="font-mono text-sm">{address?.slice(0, 6)}…{address?.slice(-4)}</code>
            </div>
          </CardContent>
          <CardFooter>
            <Button
              onClick={generateQuote}
              disabled={!address || !amount || !expiryHours}
              className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white px-8 py-4 rounded-xl font-semibold"
            >
              Generate Quote & QR
            </Button>
          </CardFooter>
        </Card>

        {invoiceId && qrDataUrl && (
          <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200 mt-6">
            <CardHeader>
              <CardTitle className="text-xl font-semibold">Invoice Quote</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col items-center gap-4">
                <img src={qrDataUrl} alt="Invoice QR" className="w-48 h-48" />
                <p className="text-sm text-gray-600 font-mono break-all">{invoiceId}</p>
                <p className="text-sm text-gray-600">
                  Amount: {amount} tUSD8 &nbsp;|&nbsp; Expires in {expiryHours} hours
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg text-sm text-gray-700 border border-gray-100">
                <p className="font-medium mb-2">Quote Payload (for scanning):</p>
                <code className="block text-xs font-mono text-gray-500 break-all">
                  {JSON.stringify({
                    invoiceId,
                    merchant: address,
                    signer: signer || address,
                    token: TUSD8_ADDRESS,
                    amount: amountToBaseUnits(amount, 6),
                    expiration: Math.floor(Date.now() / 1000) + parseInt(expiryHours) * 3600,
                    payer: payer || "0x0000000000000000000000000000000000000000",
                    nonce: generateNonce(),
                  })}
                </code>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
