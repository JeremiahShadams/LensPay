/**
 * Thin client for the LensPay API (apps/api).
 *
 * Base URL defaults to http://localhost:4000 and can be overridden with
 * NEXT_PUBLIC_API_BASE_URL. All payment-critical data is verified
 * server-side; the frontend never treats a response as settlement evidence.
 */

const BASE_URL = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_BASE_URL)
  ? process.env.NEXT_PUBLIC_API_BASE_URL
  : 'http://localhost:4000';

async function request<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = body && body.error ? body.error : body && body.message ? body.message : `Request failed (${res.status})`;
    throw new Error(err);
  }
  return body;
}

export type SignedPaymentRequestInput = {
  requestId?: string;
  merchantId?: string;
  invoiceRef?: string;
  networkId?: string;
  asset?: { policyId?: string; assetNameHex?: string; decimals?: number };
  amountBaseUnits?: string;
  recipient?: string;
  createdAt?: string;
  expiresAt?: string;
  nonce?: string;
};

export type SignedPaymentRequest = {
  schemaVersion: number;
  requestId: string;
  merchantId: string;
  invoiceRef: string;
  networkId: string;
  asset: { policyId: string; assetNameHex: string; decimals: number };
  amountBaseUnits: string;
  recipient: string;
  createdAt: string;
  expiresAt: string;
  nonce: string;
  merchantKeyId: string;
  signature: string;
};

export type VerifiedPaymentRequest = {
  ok: true;
  request: SignedPaymentRequest & { verifiedAt: string; verifiedBy: string; keyIdUsed: string };
  merchant: { merchantId: string; displayName: string };
  keyIdUsed: string;
};

export type VerificationFail = {
  ok: false;
  reason: string;
  message: string;
};

export type VerificationResult = VerifiedPaymentRequest | VerificationFail;

export type UploadInitiateResult = { captureId: string; storageKey: string };

export type InvoiceRecord = {
  id: string;
  amount: string;
  currency: string;
  note: string | null;
  status: string;
  createdAt: string;
};

export const api = {
  health: () => request<{ status: string; service: string }>('/health'),
  ready: () => request<{ status: string; service: string; dependencies: unknown }>('/ready'),
  merchants: () => request<{ merchants: unknown[] }>('/merchants'),

  signPaymentRequest: (input: SignedPaymentRequestInput) =>
    request<{ signedRequest: SignedPaymentRequest; publicKeyPem: string }>(
      '/merchants/demo/sign-payment-request',
      { method: 'POST', body: JSON.stringify(input) },
    ),

  verifyPaymentRequest: (signedRequest: unknown, now?: string) =>
    request<VerificationResult>('/payment-requests/verify', {
      method: 'POST',
      body: JSON.stringify({ signedRequest, now }),
    }),

  initiateUpload: (input: { originalFilename?: string; userId?: string }) =>
    request<UploadInitiateResult>('/uploads/initiate', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  completeUpload: (captureId: string, body: { data: string; mimeType: string }) =>
    request<{ captureId: string; status: string; mimeType: string; sizeBytes: number }>(
      `/uploads/${encodeURIComponent(captureId)}/complete`,
      { method: 'POST', body: JSON.stringify(body) },
    ),

  uploadStatus: (captureId: string) =>
    request<{ captureId: string; status: string; mimeType: string; sizeBytes: number; createdAt: string; updatedAt: string }>(
      `/uploads/${encodeURIComponent(captureId)}/status`,
    ),

  getInvoices: () =>
    request<{ invoices: InvoiceRecord[] }>('/invoices'),

  getInvoiceById: (id: string) =>
    request<{ invoice: InvoiceRecord }>(`/invoices/${encodeURIComponent(id)}`),

  createPaymentIntent: (input: { requestId: string }) =>
    request<{
      ok: boolean;
      decision?: string;
      message?: string;
      reason?: string;
      payment?: {
        paymentId: string;
        requestId: string;
        state: string;
        amountBaseUnits: string;
        asset: { policyId: string; assetNameHex: string; decimals: number };
        recipient: string;
        networkId: string;
        idempotencyKey: string;
      };
      policy?: {
        decision: string;
        reasonCode: string;
        reasonMessage: string;
        evaluatedAt: string;
      };
    }>('/payment-intents', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getPaymentIntent: (id: string) =>
    request<{
      payment: {
        paymentId: string;
        requestId: string;
        state: string;
        amountBaseUnits: string;
        asset: { policyId: string; assetNameHex: string; decimals: number };
        recipient: string;
        networkId: string;
        idempotencyKey: string;
        createdAt: string;
        updatedAt: string;
      };
    }>(`/payment-intents/${encodeURIComponent(id)}`),

  prepareTransaction: (
    id: string,
    input: {
      utxos: Array<{
        txHash: string;
        txIndex: number;
        amount: Array<{ unit: string; quantity: string }>;
        address: string;
      }>;
      changeAddress: string;
      ttl?: number;
    },
  ) =>
    request<{
      ok: boolean;
      message?: string;
      transaction?: {
        cbor: string;
        fee: string;
        totalInput: string;
        totalOutput: string;
        change: string;
      };
      policy?: {
        decision: string;
        reasonCode: string;
        reasonMessage: string;
        evaluatedAt: string;
      };
    }>(`/payment-intents/${encodeURIComponent(id)}/prepare-transaction`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  getNetworkInfo: () =>
    request<{
      network: {
        id: string;
        name: string;
        networkMagic: number;
        providerUrl: string;
        testnet: boolean;
      };
      asset: {
        network: string;
        policyId: string;
        assetNameHex: string;
        decimals: number;
        ticker: string;
        displayName: string;
      };
      protocolParams: {
        coinsPerUtxoByte: number;
        minFeeA: number;
        minFeeB: number;
        keyDeposit: number;
        poolDeposit: number;
      };
      slot: number;
    }>('/network-info'),
};
