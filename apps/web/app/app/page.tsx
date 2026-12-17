import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ArrowRight, FilePlus2, Files, ShieldCheck } from 'lucide-react';
import { AppFrame } from '@/components/lenspay';
import { getSession } from '@/lib/server-auth';
import type { InvoiceRecord } from '@/lib/invoice-types';
import { api } from '@/lib/api';

export const instant = false;

export default async function MerchantOverview() {
  const headersList = await headers();
  const session = await getSession(headersList);
  if (!session?.user) redirect('/sign-in?next=%2Fapp');

  let invoices: InvoiceRecord[] = [];
  let unavailable = false;
  try {
    const res = await api.getInvoices();
    invoices = res.invoices ?? [];
  } catch {
    unavailable = true;
  }

  const recent = invoices.slice(0, 5);
  const firstName = session.user.name.trim().split(/\s+/)[0] || 'there';

  return (
    <AppFrame mode="payment">
      <main className="workspace-main">
        <div className="workspace-topline"><span>MERCHANT WORKSPACE</span><span>{session.user.email}</span></div>
        <section className="dashboard-welcome">
          <div><span className="eyebrow"><span className="eyebrow-line" /> YOUR PRIVATE WORKSPACE</span><h1>Good to see you, {firstName}.</h1><p>Private drafts stay in your account. Payment requests are verified server-side before any payment is proposed.</p></div>
          <Link className="button button-primary" href="/create"><FilePlus2 size={17} /> Create payment request</Link>
        </section>
        <section className="dashboard-grid" aria-label="Workspace overview">
          <article className="dashboard-stat"><span>PRIVATE DRAFTS</span><strong>{unavailable ? '—' : invoices.length}</strong><small>{unavailable ? 'Invoice data unavailable' : 'Stored for your account'}</small></article>
          <article className="dashboard-stat"><span>VERIFIED REQUESTS</span><strong>—</strong><small>View from payment request links</small></article>
          <article className="dashboard-stat"><span>SETTLEMENTS</span><strong>—</strong><small>Verify each receipt from its public link</small></article>
        </section>
        <section className="dashboard-panel">
          <div className="dashboard-panel-head"><div><span className="panel-label">RECENT ACTIVITY</span><h2>Recent drafts</h2></div><Link className="inline-link" href="/app/invoices">View all <ArrowRight size={15} /></Link></div>
          {unavailable ? (
            <div className="dashboard-empty"><ShieldCheck size={22} /><h3>Invoice data could not be loaded.</h3><p>Try again after confirming the database connection and schema.</p></div>
          ) : recent.length === 0 ? (
            <div className="dashboard-empty"><Files size={22} /><h3>Your workspace is ready.</h3><p>Create a payment request to get started. Drafts are private to your account.</p><Link className="button button-quiet" href="/create">Create a payment request <ArrowRight size={15} /></Link></div>
          ) : (
            <ul className="dashboard-invoice-list">{recent.map((invoice) => <li key={invoice.id}><Link href={`/app/invoices/${invoice.id}`}><span className="invoice-doc-icon"><Files size={16} /></span><span className="invoice-row-copy"><strong>{invoice.note || 'Untitled draft'}</strong><small>{new Date(invoice.createdAt).toLocaleDateString('en-US', { timeZone: 'UTC', dateStyle: 'medium' })} · {invoice.status}</small></span><strong className="invoice-row-amount">{invoice.amount} {invoice.currency}</strong><ArrowRight size={15} /></Link></li>)}</ul>
          )}
        </section>
        <p className="workspace-disclaimer">Private drafts are not issued payment requests. A signed payment request is required before any payment can be proposed.</p>
      </main>
    </AppFrame>
  );
}
