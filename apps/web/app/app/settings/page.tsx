import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ArrowRight, LockKeyhole, UserRound } from 'lucide-react';
import { AppFrame } from '@/components/lenspay';
import { getSession } from '@/lib/server-auth';

export const instant = false;

export default async function SettingsPage() {
  const headersList = await headers();
  const session = await getSession(headersList);
  if (!session?.user) redirect('/sign-in?next=%2Fapp%2Fsettings');

  return (
    <AppFrame mode="payment">
      <main className="workspace-main">
        <div className="workspace-topline"><span>ACCOUNT SETTINGS</span><span>{session.user.email}</span></div>
        <div className="dashboard-welcome dashboard-welcome-compact"><div><span className="eyebrow"><span className="eyebrow-line" /> ACCOUNT</span><h1>Settings</h1><p>Review your account and security configuration.</p></div></div>
        <div className="settings-list">
          <Link href="/app/settings/profile"><span className="settings-icon"><UserRound size={18} /></span><span><strong>Profile</strong><small>{session.user.name} · {session.user.email}</small></span><ArrowRight size={16} /></Link>
          <Link href="/app/settings/security"><span className="settings-icon"><LockKeyhole size={18} /></span><span><strong>Sign-in and security</strong><small>Email and password sign-in</small></span><ArrowRight size={16} /></Link>
        </div>
      </main>
    </AppFrame>
  );
}
