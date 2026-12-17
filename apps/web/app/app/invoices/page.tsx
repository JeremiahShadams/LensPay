import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { Search, ArrowRight, Files } from 'lucide-react';
import { AppFrame } from '@/components/lenspay';
import { getSession } from '@/lib/server-auth';
import { api, type InvoiceRecord } from '@/lib/api';

export const instant = false;

export default async function InvoicesPage() {
  const headersList = await headers();
  const session = await getSession(headersList);
  if (!session?.user) redirect('/sign-in?next=%2Fapp%2Finvoices');

  let invoices: InvoiceRecord[] = [];
  let unavailable = false;
  try {
    const res = await api.getInvoices();
    invoices = res.invoices ?? [];
  } catch {
    unavailable = true;
  }

  return (
    <AppFrame mode="payment">
      <main className="workspace-main">
        <div className="workspace-topline"><span>MERCHANT WORKSPACE</span><span>{session.user.email}</span></div>
        <div className="dashboard-welcome dashboard-welcome-compact">
          <div><span className="eyebrow"><span className="eyebrow-line" /> YOUR DOCUMENTS</span><h1>Invoices</h1><p>Search private database drafts. Drafts are not signed or issued payment requests.</p></div>
        </div>
        {unavailable ? (
          <div className="dashboard-empty"><h2>Invoice data is unavailable.</h2><p>Check the database connection before trying again.</p></div>
        ) : (
          <section className="dashboard-panel invoice-management-panel">
            <div className="dashboard-panel-head"><div><span className="panel-label">PRIVATE TO YOUR ACCOUNT</span><h2>Invoice drafts <span className="result-count">{invoices.length}</span></h2></div><Link className="button button-primary" href="/create">Create payment request <ArrowRight size={15} /></Link></div>
            <label className="invoice-search" htmlFor="invoice-search"><Search size={17} /><span className="sr-only">Search invoices</span><input id="invoice-search" defaultValue="" placeholder="Search note, ID, or status" /></label>
            {invoices.length === 0 ? (
              <div className="dashboard-empty"><Files size={22} /><h3>No drafts yet.</h3><p>Create a payment request to get started.</p></div>
            ) : (
              <ul className="dashboard-invoice-list">{invoices.map((invoice) => <li key={invoice.id}><Link href={`/app/invoices/${invoice.id}`}><span className="invoice-doc-icon"><Files size={16} /></span><span className="invoice-row-copy"><strong>{invoice.note || 'Untitled draft'}</strong><small>{invoice.id} · {new Date(invoice.createdAt).toLocaleDateString('en-US', { timeZone: 'UTC', dateStyle: 'medium' })}</small></span><span className="invoice-status">{invoice.status}</span><strong className="invoice-row-amount">{invoice.amount} {invoice.currency}</strong><ArrowRight size={15} /></Link></li>)}</ul>
            )}
          </section>
        )}
        <p className="workspace-disclaimer">These database drafts are not shareable payment links. A signed payment request is required before any payment can be proposed.</p>
      </main>
    </AppFrame>
  );
}
