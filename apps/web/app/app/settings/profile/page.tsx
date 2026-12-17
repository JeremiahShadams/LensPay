import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { AppFrame } from '@/components/lenspay';
import { getSession } from '@/lib/server-auth';

export const instant = false;

export default async function ProfileSettingsPage() {
  const headersList = await headers();
  const session = await getSession(headersList);
  if (!session?.user) redirect('/sign-in?next=%2Fapp%2Fsettings%2Fprofile');

  return (
    <AppFrame mode="payment">
      <main className="workspace-main">
        <div className="workspace-topline"><span>ACCOUNT SETTINGS</span><span>{session.user.email}</span></div>
        <div className="dashboard-welcome dashboard-welcome-compact"><div><span className="eyebrow"><span className="eyebrow-line" /> PROFILE</span><h1>Profile details</h1><p>Account fields currently supported by this LensPay snapshot.</p></div></div>
        <section className="profile-details"><div><span>Name</span><strong>{session.user.name}</strong></div><div><span>Email</span><strong>{session.user.email}</strong></div><p>Profile editing is not implemented in this version. No changes have been made to your account.</p></section>
      </main>
    </AppFrame>
  );
}
