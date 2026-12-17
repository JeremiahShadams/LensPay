'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Camera, Check, ImageUp, ScanLine, X } from 'lucide-react';
import { BrowserQRCodeReader } from '@zxing/browser';
import { parseLensPayQR } from '@/lib/qr';
import { Button } from '@/components/ui/button';

type DetectedCode = { rawValue: string };
type QrDetector = { detect: (source: CanvasImageSource) => Promise<DetectedCode[]> };
type QrDetectorConstructor = new (options?: { formats: string[] }) => QrDetector;

declare global {
  interface Window {
    BarcodeDetector?: QrDetectorConstructor;
  }
}

const MAX_PAYLOAD = 4096;

export function InvoiceScanner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const scanLockRef = useRef(false);
  const [manualValue, setManualValue] = useState('');
  const [decodedValue, setDecodedValue] = useState('');
  const [message, setMessage] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [isReading, setIsReading] = useState(false);

  const readerRef = useRef<BrowserQRCodeReader | null>(null);

  function stopCamera() {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  }

  function handleDecoded(raw: string) {
    const value = raw.trim();
    if (!value) return;
    if (value.length > MAX_PAYLOAD) {
      setMessage('This payload is too large to be a LensPay payment reference.');
      return;
    }
    const parsed = parseLensPayQR(value);
    if (parsed) {
      stopCamera();
      setDecodedValue(value);
      setMessage('QR content decoded. It has not been authenticated or verified.');
      return;
    }
    // Unknown scheme — still show it but mark unverified; the verify page will reject it.
    stopCamera();
    setDecodedValue(value);
    setMessage('Decoded content is not a recognized LensPay payment link. It remains unverified.');
  }

  async function startCamera() {
    setMessage('');
    setDecodedValue('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage('Camera access is not available in this browser. Upload a QR image or enter an invoice link instead.');
      return;
    }

    try {
      readerRef.current = new BrowserQRCodeReader();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;
      if (!videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        return;
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraActive(true);
      setMessage('Camera active. Hold one invoice QR code inside the frame.');

      const scanFrame = async () => {
        if (!videoRef.current || !readerRef.current || !streamRef.current) return;
        if (!scanLockRef.current && videoRef.current.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          scanLockRef.current = true;
          try {
            const result = await readerRef.current.decode(videoRef.current);
            if (result) {
              handleDecoded(result.getText());
              scanLockRef.current = false;
              return;
            }
          } catch {
            // No QR in this frame — keep scanning.
          } finally {
            scanLockRef.current = false;
          }
        }
        if (streamRef.current) frameRef.current = requestAnimationFrame(scanFrame);
      };
      frameRef.current = requestAnimationFrame(scanFrame);
    } catch {
      stopCamera();
      setMessage('Camera permission was denied or the camera is unavailable. You can still upload an image or enter a link.');
    }
  }

  async function handleImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setMessage('');
    setDecodedValue('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage('Choose an image file containing one QR code.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMessage('This image is larger than 10 MB. Choose a smaller image.');
      return;
    }

    setIsReading(true);
    try {
      const { decodeQRFromFile } = await import('@/lib/qr');
      const text = await decodeQRFromFile(file);
      if (!text) {
        setMessage('No QR code was detected in this image. Try a clearer image or enter the invoice link manually.');
        return;
      }
      handleDecoded(text);
    } catch {
      setMessage('This image could not be decoded. Try another image or enter the invoice link manually.');
    } finally {
      setIsReading(false);
    }
  }

  function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = manualValue.trim();
    if (!value) return;
    setDecodedValue(value);
    const parsed = parseLensPayQR(value);
    setMessage(parsed ? 'Invoice link entered. It has not been authenticated or verified.' : 'Invoice content entered. It has not been authenticated or verified.');
  }

  function continueToReview() {
    if (!decodedValue) return;
    const raw = decodedValue.trim();
    const parsed = parseLensPayQR(raw);
    if (parsed?.requestId) {
      router.push(`/verify?request=${encodeURIComponent(parsed.requestId)}`);
      return;
    }
    // Fall back: treat raw payload as unverified and let the verify page reject it.
    router.push(`/verify?payload=${encodeURIComponent(raw)}`);
  }

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  return (
    <div className="scan-panel">
      <div className={`scan-visual${cameraActive ? ' scan-visual-active' : ''}`}>
        <div className="scan-aperture">
          {cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              aria-label="Live camera view for scanning an invoice QR code"
            />
          ) : (
            <ScanLine size={39} />
          )}
          <span className="scan-focus top-left" /><span className="scan-focus top-right" />
          <span className="scan-focus bottom-left" /><span className="scan-focus bottom-right" />
          {cameraActive && <span className="scan-beam" aria-hidden="true" />}
        </div>
        <span>{cameraActive ? 'CAMERA ON · QR DECODE ONLY' : 'QR DECODE · NO SIGNATURE CHECK'}</span>
      </div>
      <p className="muted-note">Camera frames and selected images are processed in this browser. LensPay does not upload them.</p>
      <div className="scanner-actions">
        {cameraActive ? (
          <Button variant="quiet" type="button" onClick={stopCamera}><X size={16} /> Stop camera</Button>
        ) : (
          <Button type="button" onClick={startCamera}><Camera size={16} /> Start camera</Button>
        )}
        <label className="button variant-quiet upload-button">
          <ImageUp size={16} /> {isReading ? 'Reading image…' : 'Upload QR image'}
          <input type="file" accept="image/*" onChange={handleImage} disabled={isReading} aria-label="Upload an invoice QR image" />
        </label>
      </div>
      <form className="manual-invoice-form" onSubmit={handleManualSubmit}>
        <label htmlFor="invoice-link">Or enter invoice link / payload</label>
        <div className="manual-entry-row">
          <input id="invoice-link" type="text" value={manualValue} onChange={(event) => setManualValue(event.target.value)} maxLength={4096} autoComplete="off" placeholder="Paste a link or invoice payload" />
          <Button type="submit" disabled={!manualValue.trim()}>Review</Button>
        </div>
      </form>
      {message && <p className="scanner-message" role="status"><AlertCircle size={16} />{message}</p>}
      {decodedValue && (
        <div className="decoded-preview">
          <div className="decoded-preview-title"><Check size={16} /><strong>Decoded content</strong><span>Unverified</span></div>
          <code>{decodedValue.slice(0, 420)}{decodedValue.length > 420 ? '…' : ''}</code>
          <Button type="button" onClick={continueToReview}>Continue to review <ArrowRight size={16} /></Button>
        </div>
      )}
    </div>
  );
}
