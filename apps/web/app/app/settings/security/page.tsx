import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { AppFrame } from '@/components/lenspay';
import { getSession } from '@/lib/server-auth';

export const instant = false;

export default async function SecuritySettingsPage() {
  const headersList = await headers();
  const session = await getSession(headersList);
  if (!session?.user) redirect('/sign-in?next=%2Fapp%2Fsettings%2Fsecurity');

  return (
    <AppFrame mode="payment">
      <main className="workspace-main">
        <div className="workspace-topline"><span>ACCOUNT SETTINGS</span><span>{session.user.email}</span></div>
        <div className="dashboard-welcome dashboard-welcome-compact"><div><span className="eyebrow"><span className="eyebrow-line" /> ACCESS CONTROL</span><h1>Sign-in and security</h1><p>Authentication is provided by LensPay email and password sign-in.</p></div></div>
        <section className="profile-details"><div><span>Sign-in method</span><strong>Email and password</strong></div><div><span>Email verification</span><strong>Not configured</strong></div><div><span>Password recovery</span><strong>Email delivery is not configured</strong></div><p>Active-session management is not exposed in this interface. For account access issues, use the project's configured support channel once one is supplied.</p></section>
        <Link href="/forgot-password"><ArrowRight size={15} /> Password recovery availability</Link>
      </main>
    </AppFrame>
  );
}
