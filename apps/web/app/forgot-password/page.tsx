import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ForgotPasswordPage() {
  return (
    <section className="workflow-panel">
      <div className="panel-kicker"><span className="panel-icon"><AlertCircle size={18} /></span><span>PASSWORD RECOVERY</span></div>
      <h1>Password recovery</h1>
      <p>Password reset email delivery is not configured for this project. LensPay will not claim that a reset email was sent.</p>
      <div className="scanner-message" role="alert"><strong>Recovery unavailable</strong><span>Configure and test an email provider before enabling password recovery.</span></div>
      <Link href="/sign-in"><Button variant="quiet">Return to sign in</Button></Link>
    </section>
  );
}
