import fastify from 'fastify';
import cors from '@fastify/cors';
import Redis from 'ioredis';
import crypto from 'crypto';
import {
  generateKeyPair,
  exportPublicKeyPem,
  signPayload,
  type KeyPair,
} from './signing';
import { merchantRegistry } from './merchant';
import { paymentRequestVerifier } from './payment-requests';
import { uploadService } from './uploads';
import {
  initDb,
  healthcheck,
  merchantRepository,
  merchantSigningKeyRepository,
  userRepository,
  accountRepository,
  verificationRepository,
  sessionRepository,
  invoiceRepository,
  paymentRequestRepository,
  paymentEventRepository,
  paymentIntentRepository,
} from '@lenspay/db';
import {
  buildUnsignedTransaction,
  type UTxO,
} from '@lenspay/cardano';
import {
  checkAuth,
  createSession,
  revokeSession,
  hashPassword,
  verifyPassword,
  generateSessionToken,
  extractSessionToken,
  SESSION_TTL_MS,
  type AuthUser,
  type SessionContext,
} from './auth';
import { evaluatePayment, type PolicyConfig } from '@lenspay/domain';
import { createCardanoAdapter } from '@lenspay/cardano';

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

  // Persist demo merchant to the database if the database is ready.
  // Runs in an async IIFE because buildApp is synchronous.
  (async () => {
    if (dbReady) {
      try {
        const existing = await merchantRepository.findByMerchantId('mer_demo_001');
        if (!existing) {
          await merchantRepository.create({
            merchantId: 'mer_demo_001',
            displayName: 'LensPay Demo Merchant',
            status: 'active',
            verificationStatus: 'verified',
            verificationEvidence: 'demo-local-seed',
            supportedNetworks: ['cardano:preprod'],
            supportedAssets: [{ policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex' }],
            createdAt: now,
            updatedAt: now,
          });
          await merchantSigningKeyRepository.create({
            merchantId: 'mer_demo_001',
            keyId: demoMerchantKeyId,
            publicKeyPem: exportPublicKeyPem(demoKeyPair.publicKey),
            status: 'active',
            validFrom: new Date(validFrom),
            validTo: new Date(validTo),
            createdAt: now,
          });
        }
      } catch {
        // Non-fatal: in-memory registry is the fallback for demo.
      }
    }
  })();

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

    // Persist the signed payment request in the database for verification
    // and replay protection. The request is stored before signature so that
    // the verify endpoint can look it up and check nonce/replay status.
    if (dbReady) {
      try {
        const existing = await paymentRequestRepository.findByRequestId(
          signedRequest.requestId,
        );
        if (!existing) {
          await paymentRequestRepository.create({
            requestId: signedRequest.requestId,
            merchantId: signedRequest.merchantId,
            invoiceRef: signedRequest.invoiceRef,
            networkId: signedRequest.networkId,
            policyId: signedRequest.asset.policyId,
            assetNameHex: signedRequest.asset.assetNameHex,
            decimals: signedRequest.asset.decimals,
            amountBaseUnits: signedRequest.amountBaseUnits,
            recipient: signedRequest.recipient,
            createdAt: new Date(signedRequest.createdAt),
            expiresAt: new Date(signedRequest.expiresAt),
            nonce: signedRequest.nonce,
            merchantKeyId: signedRequest.merchantKeyId,
            signature: signedRequest.signature,
          });
        }
      } catch {
        // Non-fatal: in-memory registry is the fallback for demo.
      }
    }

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

  // --- Authentication routes ---

  // Simple in-memory rate limiter for auth endpoints (demo only;
  // production should use Redis-backed rate limiting).
  const authAttempts = new Map<string, { count: number; firstAttempt: number }>();
  const AUTH_RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
  const AUTH_RATE_LIMIT_MAX = 10;

  function checkRateLimit(identifier: string): { allowed: boolean; retryAfter?: number } {
    const now = Date.now();
    const entry = authAttempts.get(identifier);
    if (!entry) {
      authAttempts.set(identifier, { count: 1, firstAttempt: now });
      return { allowed: true };
    }
    if (now - entry.firstAttempt > AUTH_RATE_LIMIT_WINDOW_MS) {
      authAttempts.set(identifier, { count: 1, firstAttempt: now });
      return { allowed: true };
    }
    if (entry.count >= AUTH_RATE_LIMIT_MAX) {
      return { allowed: false, retryAfter: Math.ceil((AUTH_RATE_LIMIT_WINDOW_MS - (now - entry.firstAttempt)) / 1000) };
    }
    entry.count += 1;
    return { allowed: true };
  }

  app.post('/auth/register', async (request, reply) => {
    const body = request.body as { name?: string; email?: string; password?: string };
    const { name, email, password } = body ?? {};
    if (!email || !password) {
      return reply.code(400).send({ error: 'email and password are required' });
    }
    if (typeof email !== 'string' || email.length > 254) {
      return reply.code(400).send({ error: 'invalid_email', message: 'Email is invalid' });
    }
    if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
      return reply.code(400).send({ error: 'invalid_password', message: 'Password must be between 1 and 128 characters' });
    }

    const rateLimit = checkRateLimit(`register:${email}`);
    if (!rateLimit.allowed) {
      return reply.code(429).send({
        error: 'rate_limited',
        message: `Too many attempts. Try again in ${rateLimit.retryAfter} seconds.`,
      });
    }

    const existing = await userRepository.findByEmail(email);
    if (existing) {
      // Do not reveal whether the email exists; return a generic success.
      return reply.code(201).send({
        user: { id: '', name: '', email, emailVerified: false },
        session: { sessionId: '', token: '', expiresAt: new Date() },
      });
    }

    const userId = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password);

    const user = await userRepository.create({
      id: userId,
      name: name ?? email,
      email,
      emailVerified: false,
      image: undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await accountRepository.create({
      id: crypto.randomBytes(16).toString('hex'),
      accountId: email,
      providerId: 'email',
      userId: user.id,
      password: passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const { sessionId, token, expiresAt } = await createSession(user.id, {
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    reply.header(
      'Set-Cookie',
      `lenspay_session=${token}; HttpOnly; Path=/; Max-Age=${Math.floor(
        SESSION_TTL_MS / 1000,
      )}${process.env.NODE_ENV === 'production' ? '; Secure; SameSite=Lax' : '; SameSite=Lax'}`,
    );

    return reply.code(201).send({
      user: { id: user.id, name: user.name, email: user.email },
      session: { sessionId, token, expiresAt },
    });
  });

  app.post('/auth/sign-in', async (request, reply) => {
    const body = request.body as { email?: string; password?: string };
    const { email, password } = body ?? {};
    if (!email || !password) {
      return reply.code(400).send({ error: 'email and password are required' });
    }

    const rateLimit = checkRateLimit(`signin:${email}`);
    if (!rateLimit.allowed) {
      return reply.code(429).send({
        error: 'rate_limited',
        message: `Too many attempts. Try again in ${rateLimit.retryAfter} seconds.`,
      });
    }

    const user = await userRepository.findByEmail(email);
    if (!user) {
      // Always perform a dummy hash comparison to prevent timing-based
      // enumeration of registered emails.
      await verifyPassword(password, 'v1:' + crypto.randomBytes(16).toString('hex') + ':' + crypto.randomBytes(32).toString('hex'));
      return reply.code(401).send({ error: 'invalid_credentials', message: 'Invalid email or password' });
    }

    const account = await accountRepository.findByUserAndProvider(user.id, 'email');
    if (!account || !account.password || !verifyPassword(password, account.password)) {
      return reply.code(401).send({ error: 'invalid_credentials', message: 'Invalid email or password' });
    }

    // Session rotation: revoke all existing sessions for this user, then create a new one.
    const existingSessions = await sessionRepository.findByUser(user.id);
    for (const s of existingSessions) {
      await sessionRepository.deleteByToken(s.token);
    }

    const { sessionId, token, expiresAt } = await createSession(user.id, {
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });

    reply.header(
      'Set-Cookie',
      `lenspay_session=${token}; HttpOnly; Path=/; Max-Age=${Math.floor(
        SESSION_TTL_MS / 1000,
      )}${process.env.NODE_ENV === 'production' ? '; Secure; SameSite=Lax' : '; SameSite=Lax'}`,
    );

    return {
      user: { id: user.id, name: user.name, email: user.email },
      session: { sessionId, token, expiresAt },
    };
  });

  app.post('/auth/sign-out', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }
    await revokeSession(ctx.token);
    reply.header(
      'Set-Cookie',
      'lenspay_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    );
    return { ok: true };
  });

  app.get('/auth/session', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }
    return { user: ctx.user, session: ctx };
  });

  // --- Upload routes (Section 5.3) ---
  app.post('/uploads/initiate', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }
    const body = request.body as { originalFilename?: string };
    try {
      const result = await uploadService.initiateUpload(ctx.user.id, body?.originalFilename);
      return { captureId: result.captureId, storageKey: result.storageKey };
    } catch (err) {
      return reply.code(500).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/uploads/:captureId/complete', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }
    const { captureId } = request.params as { captureId: string };
    const body = request.body as { data: string; mimeType: string };
    if (!body?.data || !body?.mimeType) {
      return reply.code(400).send({ error: 'data and mimeType are required' });
    }
    const record = uploadService.getStatus(captureId);
    if (!record) {
      return reply.code(404).send({ error: 'Upload not found' });
    }
    if (record.userId !== ctx.user.id) {
      return reply.code(403).send({ error: 'forbidden', message: 'Not your upload' });
    }
    try {
      const updated = await uploadService.completeUpload(captureId, body.data, body.mimeType);
      return {
        captureId: updated.captureId,
        status: updated.status,
        mimeType: updated.mimeType,
        sizeBytes: updated.sizeBytes,
      };
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/uploads/:captureId/status', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }
    const { captureId } = request.params as { captureId: string };
    const record = uploadService.getStatus(captureId);
    if (!record) {
      return reply.code(404).send({ error: 'Upload not found' });
    }
    if (record.userId !== ctx.user.id) {
      return reply.code(403).send({ error: 'forbidden', message: 'Not your upload' });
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

  // --- Invoice routes ---
  app.get('/invoices', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }
    try {
      const rows = await invoiceRepository.findByUser(ctx.user.id);
      return {
        invoices: rows.map((row) => ({
          id: row.id,
          amount: row.amount,
          currency: row.currency,
          note: row.note,
          status: row.status,
          createdAt: row.createdAt.toISOString(),
        })),
      };
    } catch (err) {
      return reply.code(500).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/invoices/:id', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }
    const { id } = request.params as { id: string };
    try {
      const invoice = await invoiceRepository.findById(id);
      if (!invoice) {
        return reply.code(404).send({ error: 'Invoice not found' });
      }
      if (invoice.userId !== ctx.user.id) {
        return reply.code(403).send({ error: 'forbidden', message: 'Not your invoice' });
      }
      return {
        invoice: {
          id: invoice.id,
          amount: invoice.amount,
          currency: invoice.currency,
          note: invoice.note,
          status: invoice.status,
          createdAt: invoice.createdAt.toISOString(),
        },
      };
    } catch (err) {
      return reply.code(500).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- Payment intent routes ---
  const policyConfig: PolicyConfig = {
    supportedNetworks: ['cardano:preprod'],
    supportedAssets: [
      {
        network: 'cardano:preprod',
        policyId: 'demo_policy_id',
        assetNameHex: 'demo_asset_name_hex',
        decimals: 6,
      },
    ],
    defaultLimits: {
      maxPaymentBaseUnits: '10000000000', // 10_000 tLovelace @ 6 decimals
      cumulativeBudgetBaseUnits: '100000000000', // 100_000 tLovelace @ 6 decimals
    },
  };

  app.post('/payment-intents', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }

    const body = request.body as { requestId?: string };
    const { requestId } = body ?? {};
    if (!requestId) {
      return reply.code(400).send({ error: 'requestId is required' });
    }

    // Look up the signed payment request from the database.
    const storedRequest = await paymentRequestRepository.findByRequestId(
      requestId,
    );
    if (!storedRequest) {
      return reply.code(404).send({ error: 'payment_request_not_found', message: 'Payment request not found' });
    }

    // Reconstruct the signed request object for verification.
    const signedRequest = {
      schemaVersion: 1,
      requestId: storedRequest.requestId,
      merchantId: storedRequest.merchantId,
      invoiceRef: storedRequest.invoiceRef,
      networkId: storedRequest.networkId,
      asset: {
        policyId: storedRequest.policyId,
        assetNameHex: storedRequest.assetNameHex,
        decimals: storedRequest.decimals,
      },
      amountBaseUnits: storedRequest.amountBaseUnits,
      recipient: storedRequest.recipient,
      createdAt: storedRequest.createdAt.toISOString(),
      expiresAt: storedRequest.expiresAt.toISOString(),
      nonce: storedRequest.nonce,
      merchantKeyId: storedRequest.merchantKeyId,
      signature: storedRequest.signature,
    };

    // Verify the signature and all request constraints.
    const now = new Date().toISOString();
    const result = paymentRequestVerifier.verify(signedRequest, now);
    if (!result.ok) {
      return reply.code(400).send({ ok: false, reason: result.reason, message: result.message });
    }

    // Evaluate deterministic payment policy.
    // Compute cumulative spent by this user from settled payments.
    const userPayments = await paymentIntentRepository.findByUser(ctx.user.id);
    const cumulativeSpent = userPayments.reduce<{
      total: string;
      count: number;
    }>(
      (acc, p) => {
        if (p.state === 'SETTLED') {
          return { total: acc.total, count: acc.count + 1 };
        }
        return acc;
      },
      { total: '0', count: 0 },
    );

    const policy = evaluatePayment({
      request: result.request,
      now,
      cumulativeSpentBaseUnits: cumulativeSpent.total,
      config: policyConfig,
      // No mandate configured yet; default limits apply.
    });

    if (policy.decision === 'DENY') {
      return reply.code(403).send({
        ok: false,
        reason: policy.reasonCode,
        message: policy.reasonMessage,
        decision: 'DENY',
      });
    }

    if (policy.decision === 'REQUIRES_REVIEW') {
      return reply.code(403).send({
        ok: false,
        reason: policy.reasonCode,
        message: policy.reasonMessage,
        decision: 'REQUIRES_REVIEW',
      });
    }

    // Create the payment intent.
    const idempotencyKey = crypto.randomBytes(16).toString('hex');
    const paymentId = `pay_${crypto.randomBytes(16).toString('hex')}`;

    try {
      const intent = await paymentIntentRepository.create({
        paymentId,
        requestId: storedRequest.requestId,
        userId: ctx.user.id,
        state: 'PROPOSED',
        amountBaseUnits: storedRequest.amountBaseUnits,
        policyId: storedRequest.policyId,
        assetNameHex: storedRequest.assetNameHex,
        decimals: storedRequest.decimals,
        recipient: storedRequest.recipient,
        networkId: storedRequest.networkId,
        idempotencyKey,
      });

      // Record the policy evaluation as a payment event.
      await paymentEventRepository.create({
        id: `evt_${crypto.randomBytes(16).toString('hex')}`,
        paymentId,
        fromState: 'CREATED',
        toState: 'PROPOSED',
        eventType: 'policy_evaluated',
        reasonCode: policy.reasonCode,
        reasonMessage: policy.reasonMessage,
        metadata: { decision: policy.decision, evaluatedAt: policy.evaluatedAt },
      });

      return reply.code(201).send({
        ok: true,
        decision: 'ALLOW_USER_APPROVAL',
        payment: {
          paymentId: intent.paymentId,
          requestId: intent.requestId,
          state: intent.state,
          amountBaseUnits: intent.amountBaseUnits,
          asset: {
            policyId: intent.policyId,
            assetNameHex: intent.assetNameHex,
            decimals: intent.decimals,
          },
          recipient: intent.recipient,
          networkId: intent.networkId,
          idempotencyKey: intent.idempotencyKey,
        },
        policy: {
          decision: policy.decision,
          reasonCode: policy.reasonCode,
          reasonMessage: policy.reasonMessage,
          evaluatedAt: policy.evaluatedAt,
        },
      });
    } catch (err) {
      return reply.code(500).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/payment-intents/:id', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }

    const { id } = request.params as { id: string };
    try {
      const intent = await paymentIntentRepository.findByPaymentId(id);
      if (!intent) {
        return reply.code(404).send({ error: 'payment_intent_not_found', message: 'Payment intent not found' });
      }
      if (intent.userId !== ctx.user.id) {
        return reply.code(403).send({ error: 'forbidden', message: 'Not your payment intent' });
      }

      return {
        payment: {
          paymentId: intent.paymentId,
          requestId: intent.requestId,
          state: intent.state,
          amountBaseUnits: intent.amountBaseUnits,
          asset: {
            policyId: intent.policyId,
            assetNameHex: intent.assetNameHex,
            decimals: intent.decimals,
          },
          recipient: intent.recipient,
          networkId: intent.networkId,
          idempotencyKey: intent.idempotencyKey,
          createdAt: intent.createdAt.toISOString(),
          updatedAt: intent.updatedAt.toISOString(),
        },
      };
    } catch (err) {
      return reply.code(500).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- Network info endpoint ---
  // Returns network and asset configuration needed by the frontend
  // to build transactions and display payment details.
  app.get('/network-info', async (request, reply) => {
    const networkConfig = {
      id: 'cardano:preprod',
      name: 'Cardano Preprod',
      networkMagic: 2,
      explorerBaseUrl: 'https://preprod.cexplorer.io',
      providerUrl: process.env.CARDANO_PROVIDER_URL ?? 'http://localhost:8080',
      testnet: true,
    };
    const assetConfig = {
      network: 'cardano:preprod',
      policyId: process.env.CARDANO_ASSET_POLICY_ID ?? 'demo_policy_id',
      assetNameHex: process.env.CARDANO_ASSET_NAME_HEX ?? 'demo_asset_name_hex',
      decimals: Number(process.env.CARDANO_ASSET_DECIMALS ?? '6'),
      ticker: 'tLovelace',
      displayName: 'Demo Lovelace',
    };
    const protocolParams = {
      coinsPerUtxoByte: 4310,
      minFeeA: 4310,
      minFeeB: 0.000043734,
      keyDeposit: 2000000,
      poolDeposit: 500000000,
    };
    return {
      network: networkConfig,
      asset: assetConfig,
      protocolParams,
      slot: Date.now(), // approximate current slot
    };
  });

  // --- Prepare transaction endpoint ---
  // Builds an unsigned Cardano transaction CBOR for the payer's wallet to sign.
  // The frontend provides UTxOs from the connected wallet; the API verifies
  // everything server-side and constructs the transaction.
  app.post('/payment-intents/:id/prepare-transaction', async (request, reply) => {
    const ctx = await checkAuth(
      request.headers.authorization,
      request.headers.cookie,
    );
    if (!ctx) {
      return reply.code(401).send({ error: 'authentication_required', message: 'Session required' });
    }

    const { id } = request.params as { id: string };
    const body = request.body as { utxos?: UTxO[]; ttl?: number; changeAddress?: string };
    const { utxos, ttl, changeAddress } = body ?? {};

    if (!utxos || !Array.isArray(utxos) || utxos.length === 0) {
      return reply.code(400).send({ error: 'utxos are required' });
    }
    if (!changeAddress) {
      return reply.code(400).send({ error: 'changeAddress is required' });
    }

    // Retrieve the payment intent
    const intent = await paymentIntentRepository.findByPaymentId(id);
    if (!intent) {
      return reply.code(404).send({ error: 'payment_intent_not_found', message: 'Payment intent not found' });
    }
    if (intent.userId !== ctx.user.id) {
      return reply.code(403).send({ error: 'forbidden', message: 'Not your payment intent' });
    }
    if (intent.state !== 'PROPOSED') {
      return reply.code(400).send({ error: 'invalid_state', message: `Payment intent is in state ${intent.state}, expected PROPOSED` });
    }

    // Look up the signed payment request from the database
    const storedRequest = await paymentRequestRepository.findByRequestId(intent.requestId);
    if (!storedRequest) {
      return reply.code(404).send({ error: 'payment_request_not_found', message: 'Payment request not found' });
    }

    // Reconstruct the signed request for verification
    const signedRequest = {
      schemaVersion: 1,
      requestId: storedRequest.requestId,
      merchantId: storedRequest.merchantId,
      invoiceRef: storedRequest.invoiceRef,
      networkId: storedRequest.networkId,
      asset: {
        policyId: storedRequest.policyId,
        assetNameHex: storedRequest.assetNameHex,
        decimals: storedRequest.decimals,
      },
      amountBaseUnits: storedRequest.amountBaseUnits,
      recipient: storedRequest.recipient,
      createdAt: storedRequest.createdAt.toISOString(),
      expiresAt: storedRequest.expiresAt.toISOString(),
      nonce: storedRequest.nonce,
      merchantKeyId: storedRequest.merchantKeyId,
      signature: storedRequest.signature,
    };

    // Verify the signature and all request constraints
    const now = new Date().toISOString();
    const result = paymentRequestVerifier.verify(signedRequest, now);
    if (!result.ok) {
      return reply.code(400).send({ ok: false, reason: result.reason, message: result.message });
    }

    // Re-evaluate deterministic policy
    const userPayments = await paymentIntentRepository.findByUser(ctx.user.id);
    const cumulativeSpent = userPayments.reduce<{ total: string; count: number }>(
      (acc, p) => {
        if (p.state === 'SETTLED') {
          return { total: acc.total, count: acc.count + 1 };
        }
        return acc;
      },
      { total: '0', count: 0 },
    );

    const policyConfig = {
      supportedNetworks: ['cardano:preprod'],
      supportedAssets: [
        {
          network: 'cardano:preprod',
          policyId: 'demo_policy_id',
          assetNameHex: 'demo_asset_name_hex',
          decimals: 6,
        },
      ],
      defaultLimits: {
        maxPaymentBaseUnits: '10000000000',
        cumulativeBudgetBaseUnits: '100000000000',
      },
    };

    const policy = evaluatePayment({
        request: result.request,
        now,
        cumulativeSpentBaseUnits: cumulativeSpent.total,
        config: policyConfig,
      });

    if (policy.decision !== 'ALLOW_USER_APPROVAL') {
      return reply.code(403).send({
        ok: false,
        reason: policy.reasonCode,
        message: policy.reasonMessage,
        decision: policy.decision,
      });
    }

    // Build the unsigned transaction CBOR
    const networkConfig = {
      id: 'cardano:preprod' as const,
      name: 'Cardano Preprod',
      networkMagic: 2,
      providerUrl: process.env.CARDANO_PROVIDER_URL ?? 'http://localhost:8080',
      providerApiKey: process.env.CARDANO_PROVIDER_API_KEY,
      testnet: true,
    };

    const assetConfig = {
      network: 'cardano:preprod' as const,
      policyId: storedRequest.policyId,
      assetNameHex: storedRequest.assetNameHex,
      decimals: storedRequest.decimals,
      ticker: 'tLovelace',
      displayName: 'Demo Lovelace',
      sourceOfVerification: 'local-devnet',
      verificationDate: new Date().toISOString(),
    };

    try {
      const unsignedTx = buildUnsignedTransaction({
        changeAddress,
        utxos: utxos as any,
        recipient: storedRequest.recipient,
        amountBaseUnits: storedRequest.amountBaseUnits,
        asset: assetConfig,
        network: networkConfig,
        ttl: ttl ?? Math.floor(Date.now() / 1000) + 3600, // 1 hour from now
      });

      // Record the transaction preparation as a payment event
      await paymentEventRepository.create({
        id: `evt_${crypto.randomBytes(16).toString('hex')}`,
        paymentId: intent.paymentId,
        fromState: 'PROPOSED',
        toState: 'AWAITING_AUTHORIZATION',
        eventType: 'wallet_authorized',
        reasonCode: 'TRANSACTION_PREPARED',
        reasonMessage: 'Unsigned transaction built and ready for wallet signing',
        metadata: {
          fee: unsignedTx.fee,
          transactionSize: unsignedTx.cbor.length / 2,
        },
      });

      // Update payment intent state
      await paymentIntentRepository.updateState(intent.paymentId, 'AWAITING_AUTHORIZATION');

      return {
        ok: true,
        transaction: {
          cbor: unsignedTx.cbor,
          fee: unsignedTx.fee,
          totalInput: unsignedTx.totalInput,
          totalOutput: unsignedTx.totalOutput,
          change: unsignedTx.change,
        },
        policy: {
          decision: policy.decision,
          reasonCode: policy.reasonCode,
          reasonMessage: policy.reasonMessage,
          evaluatedAt: policy.evaluatedAt,
        },
      };
    } catch (err) {
      return reply.code(500).send({ error: err instanceof Error ? err.message : String(err) });
    }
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
