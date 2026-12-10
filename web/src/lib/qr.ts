/**
 * QR encoding/decoding helpers for LensPay.
 *
 * Encodes signed invoice quotes into QR codes for merchant-to-customer
 * transfer, and decodes scanned QR codes back into invoice quotes.
 */

import { BrowserQRCodeReader } from "@zxing/browser";
import QRCode from "qrcode";

export interface ScannedInvoice {
  quote: {
    invoiceId: string;
    merchant: string;
    signer: string;
    token: string;
    amount: string;
    expiration: number;
    payer: string;
    nonce: string;
  };
  signature: { v: number; r: string; s: string };
  raw: string;
}

/**
 * Encode an invoice quote + signature into a QR code data URL.
 */
export async function encodeInvoiceQR(
  invoiceId: string,
  merchant: string,
  signer: string,
  token: string,
  amount: string,
  expiration: number,
  payer: string,
  nonce: string,
  signature: { v: number; r: string; s: string }
): Promise<string> {
  const payload = JSON.stringify({
    type: "lenspay_invoice_v1",
    invoiceId,
    merchant,
    signer,
    token,
    amount,
    expiration,
    payer,
    nonce,
    signature: { v: signature.v, r: signature.r, s: signature.s },
  });
  return QRCode.toDataURL(payload, { width: 400, margin: 2 });
}

/**
 * Decode a QR code from an image file.
 */
export async function decodeQRFromFile(file: File): Promise<ScannedInvoice> {
  const arrayBuffer = await file.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);

  // Create a bitmap from the raw bytes for the zxing reader
  const blob = new Blob([uint8Array], { type: file.type });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
  });

  const codec = new BrowserQRCodeReader();
  const result = await codec.decodeFromImageElement(img as unknown as HTMLImageElement);

  URL.revokeObjectURL(url);

  if (!result) {
    throw new Error("No QR code found in image");
  }

  return parseInvoiceQR(result.getText());
}

/**
 * Decode a QR code from a video frame (ImageData).
 */
export async function decodeQRFromImageData(
  imageData: ImageData
): Promise<ScannedInvoice | null> {
  const codec = new BrowserQRCodeReader();
  try {
    // Convert ImageData to a data URL image for the zxing reader
    const canvas = document.createElement("canvas");
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.putImageData(imageData, 0, 0);

    const dataUrl = canvas.toDataURL("image/png");
    const img = new Image();
    img.src = dataUrl;

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
    });

    const result = await codec.decodeFromImageElement(img as unknown as HTMLImageElement);
    if (!result) return null;
    return parseInvoiceQR(result.getText());
  } catch {
    return null;
  }
}

/**
 * Parse a QR code payload into a ScannedInvoice.
 */
function parseInvoiceQR(text: string): ScannedInvoice {
  let payload: any;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("QR payload is not valid JSON");
  }

  if (payload.type !== "lenspay_invoice_v1") {
    throw new Error("Unsupported QR payload type");
  }

  const required = [
    "invoiceId", "merchant", "signer", "token", "amount",
    "expiration", "payer", "nonce", "signature",
  ];
  for (const field of required) {
    if (!(field in payload)) {
      throw new Error(`Missing required field: ${field}`);
    }
  }

  const { signature } = payload;
  if (
    !signature ||
    typeof signature.v !== "number" ||
    typeof signature.r !== "string" ||
    typeof signature.s !== "string"
  ) {
    throw new Error("Invalid signature in QR payload");
  }

  return {
    quote: {
      invoiceId: payload.invoiceId,
      merchant: payload.merchant,
      signer: payload.signer,
      token: payload.token,
      amount: payload.amount,
      expiration: payload.expiration,
      payer: payload.payer,
      nonce: payload.nonce,
    },
    signature: {
      v: signature.v,
      r: signature.r,
      s: signature.s,
    },
    raw: text,
  };
}

/**
 * Validate that a scanned invoice has all required fields and looks well-formed.
 */
export function validateScannedInvoice(scanned: ScannedInvoice): { valid: boolean; error?: string } {
  const { quote } = scanned;
  if (!quote.invoiceId || !quote.merchant || !quote.signer || !quote.token) {
    return { valid: false, error: "Missing required quote fields" };
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(quote.merchant)) {
    return { valid: false, error: "Invalid merchant address" };
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(quote.signer)) {
    return { valid: false, error: "Invalid signer address" };
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(quote.token)) {
    return { valid: false, error: "Invalid token address" };
  }
  if (!/^\d+$/.test(quote.amount) || BigInt(quote.amount) <= BigInt("0")) {
    return { valid: false, error: "Invalid amount" };
  }
  if (!quote.expiration || quote.expiration <= Date.now() / 1000) {
    return { valid: false, error: "Invoice has expired" };
  }
  return { valid: true };
}
