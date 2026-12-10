"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { decodeQRFromFile, decodeQRFromImageData, validateScannedInvoice } from "@/lib/qr";

export default function ScanInvoice() {
  const [scanned, setScanned] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleFileScan = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const result = await decodeQRFromFile(file);
      const validation = validateScannedInvoice(result);
      if (!validation.valid) {
        setError(validation.error ?? "Invalid invoice");
        return;
      }
      setScanned(result);
    } catch (err: any) {
      setError(err.message || "Failed to decode QR");
    }
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setScanning(true);
      }
    } catch (err: any) {
      setError("Camera access denied or unavailable. Use image upload instead.");
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  }, []);

  const scanFrame = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !scanning) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video.readyState === 4) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = await decodeQRFromImageData(imageData);
        if (result) {
          const validation = validateScannedInvoice(result);
          if (validation.valid) {
            stopCamera();
            setScanned(result);
            return;
          }
        }
      }
    }
    requestAnimationFrame(scanFrame);
  }, [scanning, stopCamera]);

  useEffect(() => {
    if (scanning) {
      scanFrame();
    }
    return () => {
      stopCamera();
    };
  }, [scanning, scanFrame, stopCamera]);

  return (
    <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a]">
      <header className="px-6 py-4">
        <h1 className="text-2xl font-bold">Scan Invoice</h1>
        <p className="text-sm text-gray-600">
          Scan a merchant QR code or upload an image to begin payment.
        </p>
      </header>

      <main className="max-w-xl mx-auto px-6 py-6">
        {scanned ? (
          <div>
            <Card className="rounded-2xl bg-white p-8 shadow-sm border border-green-200">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-green-700">✓ Invoice Verified</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm font-mono text-gray-700 break-all">{scanned.quote.invoiceId}</p>
                <p className="text-sm text-gray-600">
                  Merchant: {scanned.quote.merchant}&nbsp;|&nbsp;
                  Amount: {scanned.quote.amount}&nbsp;|&nbsp;
                  Token: {scanned.quote.token}
                </p>
                <p className="text-xs text-gray-500">
                  Expires: {new Date(scanned.quote.expiration * 1000).toLocaleString()}
                </p>
              </CardContent>
              <CardFooter>
                <Button
                  onClick={() => {
                    // Navigate to verify page - in a real app this would use router.push
                    window.location.href = `/verify?invoiceId=${encodeURIComponent(scanned.quote.invoiceId)}`;
                  }}
                  className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white"
                >
                  Review & Pay
                </Button>
                <Button
                  onClick={() => setScanned(null)}
                  variant="outline"
                >
                  Scan Another
                </Button>
              </CardFooter>
            </Card>
          </div>
        ) : (
          <>
            {error && (
              <Card className="rounded-2xl bg-red-50 border border-red-200 p-4 mb-6">
                <p className="text-sm text-red-700">{error}</p>
              </Card>
            )}
            <Card className="rounded-2xl bg-white p-8 shadow-sm border border-gray-200">
              <CardHeader>
                <CardTitle className="text-xl font-semibold">Camera Scan</CardTitle>
                <CardDescription>
                  Point your camera at the merchant QR code.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative aspect-video w-full rounded-xl bg-gray-100 overflow-hidden border border-gray-200 flex items-center justify-center mb-4">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                    style={scanning ? { opacity: 1 } : { opacity: 0 }}
                  />
                  <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
                  {!scanning && (
                    <div className="flex flex-col items-center justify-center h-full">
                      <p className="text-gray-500">Camera not started</p>
                    </div>
                  )}
                </div>
                <div className="flex gap-3">
                  <Button
                    onClick={startCamera}
                    disabled={scanning}
                    className="flex-1 bg-[#16a34a] hover:bg-[#15803d] text-white"
                  >
                    {scanning ? "Stop Camera" : "Start Camera"}
                  </Button>
                  <Button onClick={stopCamera} disabled={!scanning} variant="outline">
                    Stop
                  </Button>
                </div>
              </CardContent>
              <CardFooter>
                <p className="text-sm text-gray-600 mb-3">Or upload an image:</p>
                <input type="file" accept="image/*" onChange={handleFileScan} className="block w-full text-sm text-gray-500
                  file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0
                  file:text-sm file:font-semibold file:bg-[#16a34a] file:text-white
                  hover:file:bg-[#15803d]" />
              </CardFooter>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
