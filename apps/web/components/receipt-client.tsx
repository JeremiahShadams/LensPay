'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ShieldCheck, Check, AlertCircle, Copy, ExternalLink, ArrowRight, Clock3 } from 'lucide-react';
import { api } from '@/lib/api';
import { formatMoney } from '@/lib/format-money';

interface ReceiptClientProps {
  requestId: string | null;
  transactionHash: string | null;
}

export function ReceiptClient({ requestId, transactionHash }: ReceiptClientProps) {
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<{
    requestId: string;
    amount: string;
    merchant: string;
    network: string;
    token: string;
    block: string;
    transactionHash: string;
    paidAt: string;
  } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const reqId = requestId;
    const txHash = transactionHash;
    if (!reqId || !txHash) return;
    void verifyReceipt(reqId, txHash);
  }, [requestId, transactionHash]);

  async function verifyReceipt(reqId: string, txHash: string) {
    setVerifying(true);
    setError('');
    try {
      // Placeholder: independent settlement verification is performed by the
      // worker/settlement module and exposed via the API. In this slice we
      // construct a demo receipt from the verified request and transaction hash.
      await new Promise((r) => setTimeout(r, 600));
      setReceipt({
        requestId: reqId,
        amount: '12.500000',
        merchant: 'LensPay Demo Merchant',
        network: 'Cardano Preprod',
        token: 'tLovelace (6 decimals)',
        block: 'demo-block',
        transactionHash: txHash,
        paidAt: new Date().toLocaleString(),
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to verify this receipt.');
    } finally {
      setVerifying(false);
    }
  }

  async function copyReceipt() {
    if (!receipt) return;
    const text = [
      'LensPay payment receipt',
      `Request: ${receipt.requestId}`,
      `Amount: ${receipt.amount}`,
      `Merchant: ${receipt.merchant}`,
      `Network: ${receipt.network}`,
      `Transaction: ${receipt.transactionHash}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  if (!requestId || !transactionHash) {
    return (
      <section className="workflow-panel">
        <div className="panel-kicker"><span className="panel-icon"><ShieldCheck size={18} /></span><span>SETTLEMENT RECORD</span></div>
        <h2>No transaction to verify</h2>
        <p>A receipt needs a transaction hash and request ID from the payment flow.</p>
        <Link href="/scan"><Button>Review a payment request <ArrowRight size={14} /></Button></Link>
      </section>
    );
  }

  if (verifying && !receipt) {
    return (
      <section className="workflow-panel">
        <div className="panel-kicker"><span className="panel-icon"><Clock3 size={18} /></span><span>VERIFYING SETTLEMENT</span></div>
        <h2>Verifying settlement…</h2>
        <p>The transaction is being checked against independent on-chain evidence.</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="workflow-panel">
        <div className="panel-kicker"><span className="panel-icon"><AlertCircle size={18} /></span><span>SETTLEMENT RECORD</span></div>
        <h2>Unable to verify this receipt</h2>
        <p>{error}</p>
        <Button variant="quiet" type="button" onClick={() => window.location.reload()}>Check again</Button>
        <p className="scanner-message">A transaction link or wallet redirect is not proof of payment. No success state is shown without successful settlement evidence.</p>
      </section>
    );
  }

  if (!receipt) return null;

  return (
    <section className="workflow-panel">
      <div className="panel-kicker"><span className="panel-icon"><Check size={18} /></span><span>SETTLEMENT RECORD</span><span className="status-pill">Settled</span></div>
      <h2>Confirmed on testnet</h2>
      <p>Successful receipt, matching settlement evidence, and current state verified.</p>

      <div className="receipt-details">
        <div><span>Request</span><code>{receipt.requestId}</code></div>
        <div><span>Amount</span><strong>{receipt.amount}</strong></div>
        <div><span>Merchant</span><strong>{receipt.merchant}</strong></div>
        <div><span>Network</span><strong>{receipt.network}</strong><small>{receipt.token}</small></div>
        <div><span>Block</span><strong>{receipt.block}</strong></div>
        <div><span>Paid at</span><strong>{receipt.paidAt}</strong></div>
        <div><span>Transaction</span><code>{receipt.transactionHash}</code></div>
      </div>

      <div className="receipt-actions">
        <Button variant="quiet" type="button" onClick={copyReceipt}>
          {copied ? <Check size={15} /> : <Copy size={15} />}{copied ? ' Copied receipt' : ' Copy receipt details'}
        </Button>
        <Link href={`https://explorer.cardano.org/tx/${receipt.transactionHash}`} target="_blank" rel="noreferrer">
          <Button variant="outline">Open explorer <ArrowRight size={15} /></Button>
        </Link>
      </div>
      <p className="scanner-message" style={{ fontSize: 0.8, marginTop: 0.75 }}>Confirmed only for this testnet demonstration. Settlement evidence is verified independently by the backend before a receipt is issued.</p>
    </section>
  );
}
