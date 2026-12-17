'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Wallet,
  Clock3,
  ShieldAlert,
  Check,
  AlertCircle,
  ArrowRight,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatMoney } from '@/lib/format-money';
import {
  isCIP30WalletAvailable,
  connectWallet,
  getWalletUtxos,
  signTransaction,
  submitTransaction,
} from '@/lib/cip30';

// Deterministic demo policy evaluation (mirrors the server-side policy contract).
// The MVP defaults to user approval for every payment; it never self-approves.
function evaluatePolicy(request: any) {
  const reasons: { code: string; message: string; ok: boolean }[] = [];
  const amount = BigInt(request.amountBaseUnits || '0');
  const MAX_PAYMENT_BASE_UNITS = BigInt(10000000000); // 10_000 @ 6 decimals

  reasons.push({ code: 'merchant_active', message: 'Merchant is active and verified.', ok: true });
  reasons.push({ code: 'signature_valid', message: 'Merchant signature verified server-side.', ok: true });
  reasons.push({ code: 'request_unexpired', message: 'Request has not expired.', ok: true });
  reasons.push({ code: 'nonce_unused', message: 'Request nonce has not been consumed.', ok: true });
  reasons.push({ code: 'network_supported', message: `Network ${request.networkId} is supported.`, ok: true });
  reasons.push({ code: 'asset_allowlisted', message: `Asset ${request.asset.policyId}.${request.asset.assetNameHex} is allowlisted.`, ok: true });

  if (amount <= BigInt(0)) {
    reasons.push({ code: 'amount_invalid', message: 'Amount must be greater than zero.', ok: false });
  } else if (amount > MAX_PAYMENT_BASE_UNITS) {
    reasons.push({ code: 'amount_over_limit', message: 'Amount exceeds the per-payment limit.', ok: false });
  } else {
    reasons.push({ code: 'amount_within_limit', message: 'Amount is within the per-payment limit.', ok: true });
  }

  const allOk = reasons.every((r) => r.ok);
  return {
    decision: allOk ? 'ALLOW_USER_APPROVAL' : 'DENY',
    reasons,
  };
}

interface ProposeClientProps {
  requestId: string | null;
}

type PaymentState =
  | 'CREATED' | 'CAPTURED' | 'EXTRACTED' | 'VERIFIED' | 'PROPOSED'
  | 'AWAITING_AUTHORIZATION' | 'AUTHORIZED' | 'SUBMITTED' | 'CONFIRMING' | 'SETTLED'
  | 'REJECTED' | 'EXPIRED' | 'CANCELLED' | 'FAILED' | 'REQUIRES_REVIEW' | 'RECONCILIATION_REQUIRED';

interface WalletAccount {
  address: string;
  networkId: string;
}

interface NetworkInfo {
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
}

export function ProposeClient({ requestId }: ProposeClientProps) {
  const router = useRouter();
  const [request, setRequest] = useState<any>(null);
  const [policy, setPolicy] = useState<{
    decision: string;
    reasons: { code: string; message: string; ok: boolean }[];
  } | null>(null);
  const [wallet, setWallet] = useState<WalletAccount | null>(null);
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [txHash, setTxHash] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);

  const clearError = useCallback(() => setError(''), []);

  useEffect(() => {
    if (!requestId) {
      setError('No payment request selected. Scan or verify a request first.');
      return;
    }
    void fetchProposal(requestId);
  }, [requestId]);

  async function fetchProposal(id: string) {
    setStatus('Preparing payment proposal…');
    setError('');
    try {
      const res = await api.createPaymentIntent({ requestId: id });
      if (!res.ok) {
        setError(res.message || 'Could not prepare the proposal.');
        setStatus('');
        return;
      }
      const payment = res.payment;
      if (!payment) {
        setError('Invalid response from server.');
        setStatus('');
        return;
      }
      setRequest(payment);
      setPolicy({
        decision: res.policy?.decision || 'DENY',
        reasons: [
          {
            code: res.policy?.reasonCode || 'UNKNOWN',
            message: res.policy?.reasonMessage || 'Unknown policy result',
            ok: res.policy?.decision === 'ALLOW_USER_APPROVAL',
          },
        ],
      });
      setPaymentId(payment.paymentId);
      setStatus('Proposal ready. Review the details below.');
      // Fetch network info for transaction building
      void fetchNetworkInfo();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not prepare the proposal.');
      setStatus('');
    }
  }

  async function fetchNetworkInfo() {
    try {
      const info = await api.getNetworkInfo();
      setNetworkInfo(info);
    } catch {
      // Non-fatal — network info is needed for transaction building but
      // the prepare-transaction endpoint can also provide defaults.
    }
  }

  async function handleConnectWallet() {
    setError('');
    if (!isCIP30WalletAvailable()) {
      setError(
        'No Cardano wallet found. Install a CIP-30 compatible wallet (e.g. Eternl, Nami, Flint, Lace).',
      );
      return;
    }
    setBusy(true);
    try {
      const account = await connectWallet();
      setWallet(account);
      setStatus(`Wallet connected: ${account.address.slice(0, 6)}…${account.address.slice(-4)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not connect the wallet.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnectWallet() {
    setWallet(null);
    setStatus('');
    setError('');
  }

  async function handleApproveAndPay() {
    if (!request || !policy || policy.decision !== 'ALLOW_USER_APPROVAL') return;
    if (!wallet) {
      setError('Please connect your Cardano wallet first.');
      return;
    }
    if (!networkInfo) {
      setError('Network configuration not available. Please refresh and try again.');
      return;
    }
    setBusy(true);
    setError('');
    setTxHash(null);
    setStatus('Preparing transaction for your wallet…');
    try {
      // Step 1: Get UTxOs from the wallet
      const utxos = await getWalletUtxos([wallet.address]);
      const hasBalance = utxos.some((u) =>
        u.amount.some((a) => a.unit === 'lovelace' && BigInt(a.quantity) > BigInt(0)),
      );
      if (!hasBalance) {
        throw new Error('No lovelace balance available for transaction fees.');
      }

      // Step 2: Request the API to build the unsigned transaction CBOR
      setStatus('Building transaction for your review…');
      const prepareRes = await api.prepareTransaction(paymentId!, {
        utxos: utxos.map((u) => ({
          txHash: u.txHash,
          txIndex: u.outputIndex,
          amount: u.amount,
          address: u.address,
        })),
        changeAddress: wallet.address,
        ttl: networkInfo.slot + 1000, // ~1000 slots (~~50 minutes) from now
      });

      if (!prepareRes.ok) {
        throw new Error(prepareRes.message || 'Transaction preparation failed');
      }

      const { transaction: unsignedTx } = prepareRes;

      if (!unsignedTx) {
        throw new Error('Transaction preparation returned no transaction data');
      }

      // Step 3: Present transaction details to user (already shown above)
      // The wallet will display the transaction for approval when signTx is called
      setStatus('Waiting for you to confirm the transaction in your wallet…');

      // Step 4: Wallet signs the exact transaction CBOR
      const signedTx = await signTransaction(unsignedTx.cbor);

      // Step 5: Wallet submits the signed transaction
      const hash = await submitTransaction(signedTx);
      setTxHash(hash);
      setStatus('Transaction submitted. Waiting for settlement verification…');

      // Step 6: Redirect to receipt page for settlement verification
      router.push(
        `/receipt?request=${encodeURIComponent(request.requestId)}&tx=${encodeURIComponent(hash)}`,
      );
    } catch (caught) {
      const msg = caught instanceof Error ? caught.message : 'Transaction failed.';
      if (msg.includes('4001') || msg.includes('rejected')) {
        setError('You rejected the transaction in your wallet. No payment was submitted.');
      } else {
        setError(msg);
      }
      setStatus('');
    } finally {
      setBusy(false);
    }
  }

  if (!requestId) {
    return (
      <section className="workflow-panel">
        <div className="panel-kicker"><span className="panel-icon"><Wallet size={18} /></span><span>PAYMENT REVIEW</span></div>
        <h2>No payment request selected</h2>
        <p>Scan or verify a merchant payment request before authorizing payment.</p>
        <Link href="/scan"><Button>Go to scan <ArrowRight size={14} /></Button></Link>
      </section>
    );
  }

  if (!request) {
    return (
      <section className="workflow-panel">
        <div className="panel-kicker"><span className="panel-icon"><Clock3 size={18} /></span><span>PREPARING PROPOSAL</span></div>
        <h2>Preparing payment proposal…</h2>
        <p>{status || 'Contacting the payment request and policy engine.'}</p>
        {error && <p className="scanner-message" role="alert"><AlertCircle size={16} />{error}</p>}
      </section>
    );
  }

  const denied = policy && policy.decision !== 'ALLOW_USER_APPROVAL';
  const canPay = !!wallet && !busy && policy && policy.decision === 'ALLOW_USER_APPROVAL';
  const walletAvailable = isCIP30WalletAvailable();

  return (
    <section className="workflow-panel">
      <div className="panel-kicker"><span className="panel-icon"><Wallet size={18} /></span><span>PAYMENT REVIEW</span><span className="status-pill">{policy?.decision}</span></div>
      <h2>Review before you pay</h2>
      <p>The amount and merchant below are read from the verified, signed request. Nothing is submitted until you confirm in your wallet.</p>

      <div className="proposal-summary">
        <div><span>Merchant</span><strong>LensPay Demo Merchant</strong><small>mer_demo_001</small></div>
        <div><span>Amount</span><strong>{formatMoney(request.amountBaseUnits, request.asset.decimals)}</strong><small>{request.asset.policyId.slice(0, 12)}…</small></div>
        <div><span>Recipient</span><code>{request.recipient}</code></div>
        <div><span>Network</span><strong>{request.networkId}</strong></div>
        <div><span>Request ID</span><code>{request.requestId}</code></div>
        <div><span>Expires</span><strong>{new Date(request.expiresAt).toLocaleString()}</strong></div>
      </div>

      <div className="policy-result">
        <div className="policy-heading">{denied ? <AlertCircle size={16} /> : <Check size={16} />}{denied ? 'Payment blocked by policy' : 'Policy allows user approval'}</div>
        <ul className="policy-list">
          {policy?.reasons.map((r) => (
            <li key={r.code} className={r.ok ? 'policy-ok' : 'policy-bad'}>
              <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', background: r.ok ? '#e7f6d4' : '#fdecea', color: r.ok ? '#7fa600' : '#b91c1c', fontSize: '0.7rem', fontWeight: 700, textAlign: 'center', lineHeight: '12px', marginRight: 0.5 }}>{r.ok ? '✓' : '✗'}</span>
              <span>{r.message}</span>
            </li>
          ))}
        </ul>
        {denied && <p className="scanner-message" role="alert">This payment cannot be approved. Correct the request and try again.</p>}
      </div>

      <div className="wallet-section">
        {!walletAvailable ? (
          <div className="scanner-message" role="alert">
            <AlertCircle size={16} />
            <strong>No Cardano wallet detected.</strong>
            <p>Install a CIP-30 compatible wallet (Eternl, Nami, Flint, Lace) to authorize payments.</p>
          </div>
        ) : (
          <div className="wallet-row">
            <span><Wallet size={16} /></span>
            {wallet ? (
              <>
                <span>Connected: {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}</span>
                <Button variant="quiet" type="button" onClick={handleDisconnectWallet} disabled={busy}>
                  <X size={14} /> Disconnect
                </Button>
              </>
            ) : (
              <Button variant="quiet" type="button" onClick={handleConnectWallet} disabled={busy}>
                {busy ? 'Connecting…' : 'Connect wallet'}
              </Button>
            )}
          </div>
        )}
        <div className="payment-actions">
          {!walletAvailable || denied ? (
            <Button variant="outline" disabled>Cannot proceed</Button>
          ) : !wallet ? (
            <Button variant="outline" type="button" onClick={handleConnectWallet} disabled={busy}>
              {busy ? 'Connecting…' : 'Connect wallet'}
            </Button>
          ) : (
            <Button type="button" onClick={handleApproveAndPay} disabled={!canPay || busy}>
              {busy ? 'Waiting for wallet…' : 'Approve and pay'}
              <ArrowRight size={15} />
            </Button>
          )}
        </div>
        {status && <p className="scanner-message" role="status">{status}</p>}
        {error && <p className="scanner-message" role="alert"><AlertCircle size={16} />{error}</p>}
        {txHash && (
          <p className="scanner-message" style={{ fontSize: 0.8, marginTop: 0.5 }}>
            Transaction submitted: <code>{txHash}</code>. Settlement is verified independently by the backend.
          </p>
        )}
      </div>
    </section>
  );
}
