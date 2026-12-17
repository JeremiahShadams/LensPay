import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ArrowRight, ReceiptText } from 'lucide-react';
import { AppFrame } from '@/components/lenspay';
import { getSession } from '@/lib/server-auth';

export const instant = false;

export default async function TransactionsPage() {
  const headersList = await headers();
  const session = await getSession(headersList);
  if (!session?.user) redirect('/sign-in?next=%2Fapp%2Ftransactions');

  return (
    <AppFrame mode="payment">
      <main className="workspace-main">
        <div className="workspace-topline"><span>PAYMENT ACTIVITY</span><span>{session.user.email}</span></div>
        <div className="dashboard-welcome dashboard-welcome-compact"><div><span className="eyebrow"><span className="eyebrow-line" /> TRANSACTIONS</span><h1>Payment history</h1><p>View verified Cardano transactions linked to your payment requests.</p></div></div>
        <section className="dashboard-empty transaction-empty"><ReceiptText size={25} /><h2>No settled transactions yet.</h2><p>Complete a payment through the Cardano payment flow to see it here. LensPay does not aggregate wallet activity across requests; open a request receipt link to inspect the verified transaction.</p><Link className="inline-link" href="/create"><ArrowRight size={15} /> Create a payment request</Link><Link className="inline-link" href="/security"><ArrowRight size={15} /> Review current capabilities</Link></section>
      </main>
    </AppFrame>
  );
}
