import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { ArrowLeft, Copy, FileCheck2, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { AppFrame } from '@/components/lenspay';
import { getSession } from '@/lib/server-auth';

export const instant = false;

export default async function InvoiceDetailPage({
  params,
}: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headersList = await headers();
  const session = await getSession(headersList);
  if (!session?.user) redirect(`/sign-in?next=${encodeURIComponent(`/app/invoices/${id}`)}`);

  let invoice;
  try {
    const res = await api.getInvoiceById(id);
    invoice = res.invoice;
  } catch {
    notFound();
  }
  if (!invoice) notFound();

  return (
    <AppFrame mode="payment">
      <main className="workspace-main">
        <div className="workspace-topline"><span>MERCHANT WORKSPACE / DRAFT</span><span>{session.user.email}</span></div>
        <Link className="inline-link back-link" href="/app/invoices"><ArrowLeft size={15} /> Back to invoices</Link>
        <section className="invoice-detail-header"><div><span className="eyebrow"><span className="eyebrow-line" /> PRIVATE DRAFT</span><h1>{invoice.note || 'Untitled invoice'}</h1><p>Draft · Created {new Date(invoice.createdAt).toLocaleString('en-US', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' })} UTC</p></div><strong className="invoice-detail-amount">{invoice.amount} <span>{invoice.currency}</span></strong></section>
        <div className="invoice-detail-grid">
          <section className="dashboard-panel invoice-detail-card"><span className="panel-label">DRAFT DETAILS</span><div className="profile-details"><div><span>Invoice ID</span><strong className="mono-value">{invoice.id}</strong></div><div><span>Amount label</span><strong>{invoice.currency} · 2 decimal places in the source draft model</strong></div><div><span>Status</span><strong>Draft — not signed or issued</strong></div><div><span>Network</span><strong>Not configured</strong></div></div><Link className="inline-link" href="/security"><ShieldAlert size={15} /> Review capability boundaries</Link></section>
          <aside className="dashboard-panel invoice-share-panel"><div className="invoice-doc-icon"><FileCheck2 size={18} /></div><h2>Not shareable yet</h2><p>This record is a private draft. There is no public invoice link, signature, or QR payment code.</p><button className="button button-quiet" type="button" disabled title="Draft sharing is not implemented"><Copy size={15} /> Share unavailable</button></aside>
        </div>
      </main>
    </AppFrame>
  );
}
