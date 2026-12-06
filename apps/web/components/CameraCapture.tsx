'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

type View = 'camera' | 'preview' | 'uploading' | 'success' | 'error';

interface CameraCaptureProps {}
export default function CameraCapture(): React.ReactElement {
  const [view, setView] = useState<View>('camera');
  const [error, setError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Start camera
  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Camera access failed';
      setCameraError(msg);
      setError(msg);
    }
  }, []);

  // Stop camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (view === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [view, startCamera, stopCamera]);

  const takePhoto = useCallback(() => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setCapturedImage(dataUrl);
    setView('preview');
  }, []);

  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      // Validate client-side before upload
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
      if (!allowed.includes(file.type)) {
        setError('Unsupported file type');
        return;
      }
      if (file.size > 10485760) {
        setError('File too large (max 10 MB)');
        return;
      }
      const arrayBuffer = await file.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      setCapturedImage(`data:${file.type};base64,${base64}`);
      setView('preview');
      e.target.value = '';
    },
    []
  );

  const uploadImage = useCallback(async () => {
    if (!capturedImage) return;
    setView('uploading');
    setUploadProgress(0);

    try {
      // Step 1: initiate upload
      const initResp = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000'}/uploads/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ originalFilename: 'capture.jpg' }),
      });
      if (!initResp.ok) throw new Error('Upload initiation failed');
      const initData = await initResp.json();
      const { captureId, storageKey } = initData;

      // Step 2: complete upload
      const mime = capturedImage.split(':')[1]?.split(';')[0] || 'image/jpeg';
      const base64Data = capturedImage.split(',')[1];
      const completeResp = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000'}/uploads/${captureId}/complete`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ data: base64Data, mimeType: mime }),
        }
      );
      if (!completeResp.ok) {
        const err = await completeResp.json();
        throw new Error(err.error || 'Upload failed');
      }
      setUploadProgress(100);
      setView('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      setView('error');
    }
  }, [capturedImage]);

  const retake = () => {
    setCapturedImage(null);
    setError(null);
    setView('camera');
  };

  const reset = () => {
    setCapturedImage(null);
    setError(null);
    setUploadProgress(0);
    setView('camera');
  };

  const isSupported = typeof navigator !== 'undefined' && !!navigator.mediaDevices;

  return (
    <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a]">
      <header className="px-4 py-6">
        <h1 className="text-3xl font-bold tracking-tight">Scan or Upload</h1>
        <p className="text-gray-600 mt-2">
          Capture a merchant QR code or invoice to begin payment.
        </p>
      </header>

      <main className="max-w-xl mx-auto px-4 space-y-6">
        {view === 'camera' && (
          <section className="rounded-2xl bg-white p-6 shadow-sm border border-gray-200">
            {!isSupported && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800">
                Camera access is not available in this browser. Use image upload below.
              </div>
            )}
            {cameraError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800 mb-4">
                {cameraError}
              </div>
            )}
            <div className="relative aspect-video w-full rounded-xl bg-gray-100 overflow-hidden border border-gray-200">
              {isSupported && !cameraError && (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-24 h-24 border-4 border-lime-500 rounded-full" />
                  </div>
                </>
              )}
              {!isSupported || cameraError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400">
                  <p className="text-lg">Camera unavailable</p>
                </div>
              ) : null}
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-4">
              {isSupported && !cameraError ? (
                <button
                  onClick={takePhoto}
                  disabled={!videoRef.current?.videoWidth}
                  className="flex-1 bg-lime-600 hover:bg-lime-700 text-white px-6 py-4 rounded-xl font-semibold text-lg shadow-md transition"
                >
                  Take Photo
                </button>
              ) : null}
              <label className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 px-6 py-4 rounded-xl font-semibold text-lg cursor-pointer transition">
                Upload Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </section>
        )}

        {view === 'preview' && capturedImage && (
          <section className="rounded-2xl bg-white p-6 shadow-sm border border-gray-200">
            <h2 className="text-xl font-semibold mb-4">Review captured image</h2>
            <div className="aspect-video w-full rounded-xl bg-gray-100 overflow-hidden border border-gray-200 relative">
              <img
                src={capturedImage}
                alt="Captured invoice or QR"
                className="w-full h-full object-contain"
              />
            </div>
            <p className="text-gray-600 text-sm mt-3">
              Verify the image before uploading. The merchant request will be
              fetched and verified separately from this image.
            </p>
            <div className="mt-6 flex gap-4">
              <button
                onClick={retake}
                className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 px-6 py-4 rounded-xl font-semibold transition"
              >
                Retake
              </button>
              <button
                onClick={uploadImage}
                className="flex-1 bg-lime-600 hover:bg-lime-700 text-white px-6 py-4 rounded-xl font-semibold shadow-md transition"
              >
                Upload & Continue
              </button>
            </div>
          </section>
        )}

        {view === 'uploading' && (
          <section className="rounded-2xl bg-white p-6 shadow-sm border border-gray-200 flex flex-col items-center justify-center min-h-[300px]">
            <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-lime-600 mb-4" />
            <h2 className="text-lg font-semibold">Uploading image…</h2>
            <p className="text-gray-600 mt-2">Preparing your payment request.</p>
            <div className="w-full mt-6 bg-gray-200 rounded-full h-2">
              <div
                className="bg-lime-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <button
              onClick={reset}
              className="mt-6 text-gray-500 hover:text-gray-800 text-sm underline"
            >
              Cancel
            </button>
          </section>
        )}

        {view === 'success' && (
          <section className="rounded-2xl bg-lime-100 border border-lime-200 p-6 shadow-sm text-center">
            <div className="w-16 h-16 bg-lime-200 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-lime-700 font-bold text-2xl">✓</span>
            </div>
            <h2 className="text-xl font-semibold">Image uploaded</h2>
            <p className="text-gray-700 mt-2">
              Your capture has been received. The payment request will be
              verified and you will be shown the merchant details before any
              payment is proposed.
            </p>
            <button
              onClick={reset}
              className="mt-6 bg-lime-600 hover:bg-lime-700 text-white px-6 py-3 rounded-xl font-semibold"
            >
                Done
            </button>
          </section>
        )}

        {view === 'error' && (
          <section className="rounded-2xl bg-red-50 border border-red-200 p-6 shadow-sm text-center">
            <h2 className="text-xl font-semibold text-red-800">Upload failed</h2>
            <p className="text-gray-700 mt-2">{error}</p>
            <button
              onClick={reset}
              className="mt-6 bg-lime-600 hover:bg-lime-700 text-white px-6 py-3 rounded-xl font-semibold"
            >
              Try Again
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
