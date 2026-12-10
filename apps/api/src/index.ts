import fastify from 'fastify';
import cors from '@fastify/cors';
import Redis from 'ioredis';
import {
  generateKeyPair,
  exportPublicKeyPem,
  signPayload,
  type KeyPair,
} from './signing';
import { merchantRegistry } from './merchant';
import { paymentRequestVerifier } from './payment-requests';
import { uploadService } from './uploads';
import { initDb, healthcheck } from '@lenspay/db';

export function buildApp() {
  const app = fastify({ logger: true });

  app.register(cors, {
    origin: process.env.APP_BASE_URL || 'http://localhost:3000',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  // Initialize PostgreSQL connection
  const databaseUrl = process.env.DATABASE_URL;
  let dbReady = false;
  if (databaseUrl) {
    try {
      initDb(databaseUrl);
      dbReady = true;
    } catch (err) {
      app.log.warn(
        { err },
        'Failed to initialize database; /ready will report not-ready',
      );
    }
  }

  // Initialize Redis client
  const redisUrl = process.env.REDIS_URL;
  let redis: Redis | null = null;
  let redisReady = false;
  if (redisUrl) {
    redis = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });
    redis
      .connect()
      .then(() => {
        redisReady = true;
        app.log.info('Redis connected');
      })
      .catch((err) => {
        app.log.warn({ err }, 'Failed to connect to Redis; /ready will report not-ready');
      });
  }

  // Seed one clearly labelled demo merchant with a test signing keypair.
  // The private key is demo-only and kept out of the repository.
  const demoKeyPair = generateKeyPair();
  const demoMerchantKeyId = 'mk_demo_2026_01';
  const now = new Date();
  const validFrom = new Date(now.getTime() - 86400000).toISOString(); // 1 day ago
  const validTo = new Date(now.getTime() + 365 * 86400000).toISOString(); // 1 year from now

  merchantRegistry.register(
    {
      merchantId: 'mer_demo_001',
      displayName: 'LensPay Demo Merchant',
      status: 'active',
      verificationStatus: 'verified',
      verificationEvidence: 'demo-local-seed',
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
      keys: [
        {
          keyId: demoMerchantKeyId,
          publicKeyPem: exportPublicKeyPem(demoKeyPair.publicKey),
          status: 'active',
          validFrom,
          validTo,
        },
      ],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    demoKeyPair
  );

  app.get('/health', async () => ({
    status: 'ok',
    service: 'lenspay-api',
  }));

  app.get('/ready', async () => {
    let dbHealth: { ok: boolean; latencyMs: number; error?: string } = {
      ok: false,
      latencyMs: 0,
      error: 'not initialized',
    };
    let redisHealth = 'PONG';

    try {
      dbHealth = await healthcheck();
    } catch {
      // Database not initialized or unreachable
    }

    if (redis) {
      try {
        redisHealth = await redis.ping();
      } catch {
        redisHealth = 'ERROR';
      }
    } else if (redisUrl) {
      redisHealth = 'ERROR';
    }

    const ready = dbHealth.ok && (redisHealth === 'PONG' || !redisUrl);

    return {
      status: ready ? 'ready' : 'not-ready',
      service: 'lenspay-api',
      dependencies: {
        database: { ok: dbHealth.ok, latencyMs: dbHealth.latencyMs },
        redis: { ok: redisHealth === 'PONG' },
      },
    };
  });

  app.get('/merchants', async () => ({
    merchants: merchantRegistry.listMerchants().map((m) => ({
      merchantId: m.merchantId,
      displayName: m.displayName,
      status: m.status,
      verificationStatus: m.verificationStatus,
      supportedNetworks: m.supportedNetworks,
      supportedAssets: m.supportedAssets,
      keys: m.keys.map((k) => ({ keyId: k.keyId, status: k.status, validFrom: k.validFrom, validTo: k.validTo })),
    })),
  }));

  app.post('/merchants/demo/sign-payment-request', async (request, reply) => {
    const body = request.body as {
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

    const merchant = merchantRegistry.getMerchant('mer_demo_001');
    if (!merchant) return reply.code(500).send({ error: 'demo merchant not found' });

    const key = merchant.keys.find((k) => k.keyId === demoMerchantKeyId);
    if (!key) return reply.code(500).send({ error: 'demo signing key not found' });

    const nowIso = new Date().toISOString();
    const expiresAt = body.expiresAt || new Date(Date.now() + 60 * 60 * 1000).toISOString(); // +1h default

    const unsignedPayload = {
      schemaVersion: 1,
      requestId: body.requestId || `prq_demo_${Date.now()}`,
      merchantId: body.merchantId || 'mer_demo_001',
      invoiceRef: body.invoiceRef || 'INV-DEMO-001',
      networkId: body.networkId || 'cardano:preprod',
      asset: {
        policyId: body.asset?.policyId || 'demo_policy_id',
        assetNameHex: body.asset?.assetNameHex || 'demo_asset_name_hex',
        decimals: body.asset?.decimals ?? 6,
      },
      amountBaseUnits: body.amountBaseUnits || '12500000',
      recipient: body.recipient || 'addr_test1demorecipient',
      createdAt: body.createdAt || nowIso,
      expiresAt,
      nonce: body.nonce || `nonce_demo_${Date.now()}`,
      merchantKeyId: demoMerchantKeyId,
    };

    const signature = signPayload(demoKeyPair.privateKey, unsignedPayload);
    const signedRequest = { ...unsignedPayload, signature };

    return { signedRequest, publicKeyPem: key.publicKeyPem };
  });

  app.post('/payment-requests/verify', async (request, reply) => {
    const body = request.body as { signedRequest: unknown; now?: string };
    if (!body || !body.signedRequest) {
      return reply.code(400).send({ ok: false, reason: 'schema_invalid', message: 'signedRequest is required' });
    }

    const result = paymentRequestVerifier.verify(body.signedRequest as any, body.now);
    if (!result.ok) {
      return reply.code(400).send({ ok: false, reason: result.reason, message: result.message });
    }

    return {
      ok: true,
      request: result.request,
      merchant: {
        merchantId: result.merchant.merchantId,
        displayName: result.merchant.displayName,
      },
      keyIdUsed: result.key.keyId,
    };
  });

  // --- Upload routes (Section 5.3) ---
  app.post('/uploads/initiate', async (request, reply) => {
    const body = request.body as { originalFilename?: string; userId?: string };
    try {
      const result = await uploadService.initiateUpload(body?.userId ?? 'demo-user', body?.originalFilename);
      return { captureId: result.captureId, storageKey: result.storageKey };
    } catch (err) {
      return reply.code(500).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/uploads/:captureId/complete', async (request, reply) => {
    const { captureId } = request.params as { captureId: string };
    const body = request.body as { data: string; mimeType: string };
    if (!body?.data || !body?.mimeType) {
      return reply.code(400).send({ error: 'data and mimeType are required' });
    }
    try {
      const record = await uploadService.completeUpload(captureId, body.data, body.mimeType);
      return {
        captureId: record.captureId,
        status: record.status,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
      };
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/uploads/:captureId/status', async (request, reply) => {
    const { captureId } = request.params as { captureId: string };
    const record = uploadService.getStatus(captureId);
    if (!record) {
      return reply.code(404).send({ error: 'Upload not found' });
    }
    return {
      captureId: record.captureId,
      status: record.status,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  });

  return app;
}

const app = buildApp();

// Only start the server when run directly, not when imported in tests.
if (!process.env.VITEST && !process.env.NODE_ENV?.includes('test')) {
  const port = Number(process.env.PORT) || 4000;
  const host = '0.0.0.0';

  app.listen({ port, host }, (err) => {
    if (err) {
      app.log.error(err);
      process.exit(1);
    }
    app.log.info(`LensPay API listening on http://${host}:${port}`);
  });
}

export default app;
