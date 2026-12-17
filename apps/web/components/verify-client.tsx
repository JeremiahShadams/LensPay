'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ShieldAlert, Check, Clock3, Copy, AlertCircle, ArrowRight, ExternalLink } from 'lucide-react';
import { api, type VerificationResult, type VerifiedPaymentRequest } from '@/lib/api';
import { formatMoney } from '@/lib/format-money';

interface VerifyClientProps {
  requestId: string | null;
  payloadParam: string | null;
}

export function VerifyClient({ requestId, payloadParam }: VerifyClientProps) {
  const router = useRouter();
  const [signedRequestJson, setSignedRequestJson] = useState(payloadParam ? decodeURIComponent(payloadParam) : '');
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (payloadParam && !result && !error) {
      void verify();
    }
  }, [payloadParam, result, error]);

  const verify = useCallback(async () => {
    const raw = signedRequestJson.trim();
    if (!raw) {
      setError('Paste a signed payment request to verify it.');
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      setError('The signed request is not valid JSON.');
      return;
    }
    setVerifying(true);
    setError('');
    setResult(null);
    try {
      const res = await api.verifyPaymentRequest(parsed);
      setResult(res);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Verification failed.');
    } finally {
      setVerifying(false);
    }
  }, [signedRequestJson]);

  function copyJson() {
    return navigator.clipboard.writeText(signedRequestJson);
  }

  if (!requestId && !payloadParam) {
    return (
      <section className="workflow-panel">
        <div className="panel-kicker"><span className="panel-icon"><ShieldAlert size={18} /></span><span>VERIFY SIGNED REQUEST</span></div>
        <h2>Verify a payment request</h2>
        <p>A decoded QR code or invoice link is not enough. Supply the signed merchant payment request (JSON) so LensPay can verify the signature, merchant, expiry, replay, network and asset server-side.</p>
        <form className="manual-invoice-form" onSubmit={(e) => { e.preventDefault(); void verify(); }}>
          <label htmlFor="signed-request">Signed payment request (JSON)</label>
          <textarea
            id="signed-request"
            value={signedRequestJson}
            onChange={(e) => setSignedRequestJson(e.target.value)}
            rows={8}
            className="text-input"
            placeholder="Paste the signed payment request JSON here"
          />
          <div className="form-actions">
            <Button type="submit" disabled={verifying}>{verifying ? 'Verifying…' : 'Verify request'}</Button>
            <Button variant="quiet" type="button" onClick={copyJson} disabled={!signedRequestJson.trim()}> <Copy size={14} /> Copy</Button>
          </div>
        </form>
        <p className="scanner-message">Paste the full signed request object as returned by the merchant’s signing endpoint.</p>
      </section>
    );
  }

  const verified = result && result.ok ? result : null;
  const failed = result && !result.ok ? result : null;

  return (
    <section className="workflow-panel">
      <div className="panel-kicker"><span className="panel-icon"><ShieldAlert size={18} /></span><span>VERIFY SIGNED REQUEST</span><span className="status-pill">{requestId ? `Request: ${requestId.slice(0, 12)}…` : 'Unverified'}</span></div>
      {failed ? (
        <>
          <div className="status-content">
            <div className="status-emblem"><AlertCircle size={25} /></div>
            <div className="status-copy">
              <span className="status-overline">Verification blocked</span>
              <h2>{failed.reason.replace(/_/g, ' ')}</h2>
              <p>{failed.message}</p>
            </div>
          </div>
          <div className="verification-actions">
            <Button variant="outline" type="button" onClick={() => router.push('/scan')}>Return to scan <ArrowRight size={14} /></Button>
          </div>
        </>
      ) : verified ? (
        <>
          <div className="status-content">
            <div className="status-emblem"><Check size={25} /></div>
            <div className="status-copy">
              <span className="status-overline">Verified merchant request</span>
              <h2>Signature, merchant and policy checks passed</h2>
              <p>The signed payment request is authenticated. Review the exact details before authorizing payment.</p>
            </div>
          </div>
          <div className="verified-details">
            <div><span>Merchant</span><strong>{verified.merchant.displayName}</strong><small>{verified.merchant.merchantId}</small></div>
            <div><span>Amount</span><strong>{formatMoney(verified.request.amountBaseUnits, verified.request.asset.decimals)}</strong><small>{verified.request.asset.policyId.slice(0, 12)}…</small></div>
            <div><span>Recipient</span><code>{verified.request.recipient}</code></div>
            <div><span>Network</span><strong>{verified.request.networkId}</strong></div>
            <div><span>Request ID</span><code>{verified.request.requestId}</code></div>
            <div><span>Expires</span><strong>{new Date(verified.request.expiresAt).toLocaleString()}</strong></div>
            <div><span>Signed by key</span><code>{verified.keyIdUsed}</code></div>
          </div>
          <div className="verification-actions">
            <Link href={`/propose?request=${encodeURIComponent(verified.request.requestId)}`}>
              <Button>Proceed to payment <ArrowRight size={15} /></Button>
            </Link>
            <Button variant="quiet" type="button" onClick={() => router.push('/scan')}>Scan another <ArrowRight size={14} /></Button>
          </div>
        </>
      ) : (
        <>
          <form className="manual-invoice-form" onSubmit={(e) => { e.preventDefault(); void verify(); }}>
            <label htmlFor="signed-request">Signed payment request (JSON)</label>
            <textarea
              id="signed-request"
              value={signedRequestJson}
              onChange={(e) => setSignedRequestJson(e.target.value)}
              rows={8}
              className="text-input"
              placeholder="Paste the signed payment request JSON here"
            />
            <div className="form-actions">
              <Button type="submit" disabled={verifying}>{verifying ? 'Verifying…' : 'Verify request'}</Button>
              <Button variant="quiet" type="button" onClick={copyJson} disabled={!signedRequestJson.trim()}> <Copy size={14} /> Copy</Button>
            </div>
          </form>
          {error && <p className="scanner-message" role="alert"><AlertCircle size={16} />{error}</p>}
        </>
      )}
    </section>
  );
}
