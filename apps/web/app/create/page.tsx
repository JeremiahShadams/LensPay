'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Check, AlertCircle, Copy, FileCheck2, ArrowRight } from 'lucide-react';
import { api, type SignedPaymentRequest, type SignedPaymentRequestInput } from '@/lib/api';
import { formatMoney } from '@/lib/format-money';

export default function CreatePage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [signedRequest, setSignedRequest] = useState<{ signedRequest: SignedPaymentRequest; publicKeyPem: string } | null>(null);
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const defaults: SignedPaymentRequestInput = {
    amountBaseUnits: '12500000',
    recipient: 'addr_test1demorecipient',
    invoiceRef: 'INV-DEMO-001',
    networkId: 'cardano:preprod',
    asset: { policyId: 'demo_policy_id', assetNameHex: 'demo_asset_name_hex', decimals: 6 },
  };

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSignedRequest(null);
    setShareUrl('');
    setBusy(true);

    const form = event.currentTarget;
    const formData = new FormData(form);

    const input: SignedPaymentRequestInput = {
      amountBaseUnits: String(formData.get('amountBaseUnits') || defaults.amountBaseUnits),
      recipient: String(formData.get('recipient') || defaults.recipient),
      invoiceRef: String(formData.get('invoiceRef') || defaults.invoiceRef),
      networkId: String(formData.get('networkId') || defaults.networkId),
      asset: {
        policyId: String(formData.get('assetPolicyId') || defaults.asset!.policyId),
        assetNameHex: String(formData.get('assetAssetNameHex') || defaults.asset!.assetNameHex),
        decimals: Number(formData.get('assetDecimals') || defaults.asset!.decimals),
      },
    };

    try {
      const res = await api.signPaymentRequest(input);
      setSignedRequest(res);
      const base = typeof window !== 'undefined' ? window.location.origin : '';
      setShareUrl(`${base}/verify?payload=${encodeURIComponent(JSON.stringify(res.signedRequest))}&request=${encodeURIComponent(res.signedRequest.requestId)}`);
      setStatus('Request signed. Share the review link with a payer to begin verification.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not sign the payment request.');
    } finally {
      setBusy(false);
    }
  }

  const [status, setStatus] = useState('');

  async function copyShare() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function copySigned() {
    if (!signedRequest) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(signedRequest.signedRequest, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  if (signedRequest) {
    const sr = signedRequest.signedRequest;
    return (
      <section className="workflow-panel">
        <div className="panel-kicker"><span className="panel-icon"><FileCheck2 size={18} /></span><span>PAYMENT REQUEST CREATED</span><span className="status-pill">Signed</span></div>
        <h2>Signed payment request</h2>
        <p>The merchant-signed request is ready. Share the review link with a payer so they can scan or paste it and verify it server-side.</p>
        <div className="request-created">
          <div><span>Request ID</span><code>{sr.requestId}</code></div>
          <div><span>Amount</span><strong>{formatMoney(sr.amountBaseUnits, sr.asset.decimals)}</strong></div>
          <div><span>Recipient</span><code>{sr.recipient}</code></div>
          <div><span>Network</span><strong>{sr.networkId}</strong></div>
          <div><span>Expires</span><strong>{new Date(sr.expiresAt).toLocaleString()}</strong></div>
        </div>
        <div className="share-actions">
          <label htmlFor="share-link">Payer review link</label>
          <div className="share-row"><input id="share-link" value={shareUrl} readOnly /><Button variant="quiet" type="button" onClick={copyShare}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? ' Copied' : ' Copy link'}</Button></div>
          <div className="signed-actions">
            <Button variant="quiet" type="button" onClick={copySigned}><Copy size={15} /> Copy signed request JSON</Button>
            <Link href={`/verify?request=${encodeURIComponent(sr.requestId)}&payload=${encodeURIComponent(JSON.stringify(sr))}`}>
              <Button>Continue to verify <ArrowRight size={15} /></Button>
            </Link>
          </div>
        </div>
        {status && <p className="scanner-message" role="status">{status}</p>}
        <p className="scanner-message" style={{ fontSize: 0.8, marginTop: 0.5 }}>Demo signing key: the private key is held server-side only and is test-only. Production merchant key custody requires a separate architecture.</p>
      </section>
    );
  }

  return (
    <section className="workflow-panel">
      <div className="panel-kicker"><span className="panel-icon"><FileCheck2 size={18} /></span><span>MERCHANT WORKSPACE</span></div>
      <h2>Create a payment request</h2>
      <p>Create a fixed-amount payment request on Cardano preprod. The request is signed with the demo merchant key and can be shared as a QR/deep link.</p>
      <form onSubmit={handleCreate} className="create-form">
        <div className="form-grid">
          <div className="field">
            <label htmlFor="amountBaseUnits">Amount (base units)</label>
            <input id="amountBaseUnits" name="amountBaseUnits" type="number" min="0" value={defaults.amountBaseUnits} required className="text-input" />
            <span className="field-note">Integer base units. No floating point.</span>
          </div>
          <div className="field">
            <label htmlFor="recipient">Recipient address</label>
            <input id="recipient" name="recipient" type="text" value={defaults.recipient} className="text-input" />
          </div>
          <div className="field">
            <label htmlFor="invoiceRef">Invoice reference</label>
            <input id="invoiceRef" name="invoiceRef" type="text" value={defaults.invoiceRef} className="text-input" />
          </div>
          <div className="field">
            <label htmlFor="networkId">Network</label>
            <input id="networkId" name="networkId" type="text" value={defaults.networkId} className="text-input" />
          </div>
          <div className="field">
            <label htmlFor="assetPolicyId">Asset policy ID</label>
            <input id="assetPolicyId" name="assetPolicyId" type="text" value={defaults.asset!.policyId} className="text-input" />
          </div>
          <div className="field">
            <label htmlFor="assetAssetNameHex">Asset name (hex)</label>
            <input id="assetAssetNameHex" name="assetAssetNameHex" type="text" value={defaults.asset!.assetNameHex} className="text-input" />
          </div>
          <div className="field">
            <label htmlFor="assetDecimals">Asset decimals</label>
            <input id="assetDecimals" name="assetDecimals" type="number" min="0" value={defaults.asset!.decimals} className="text-input" />
          </div>
        </div>
        <Button type="submit" disabled={busy}>{busy ? 'Signing request…' : 'Create signed request'} <ArrowRight size={17} /></Button>
        {error && <p className="scanner-message" role="alert"><AlertCircle size={16} />{error}</p>}
      </form>
      {status && <p className="scanner-message" role="status">{status}</p>}
    </section>
  );
}
