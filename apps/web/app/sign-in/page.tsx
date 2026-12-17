'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Mail, User, Lock, AlertCircle, ArrowRight } from 'lucide-react';
import { auth } from '@/lib/auth';

export default function SignInPage() {
  const router = useRouter();
  const pathname = usePathname();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      await auth.signIn({ email, password });
      const next = pathname.includes('next=') ? pathname : '/app';
      router.replace(next);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign in failed. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="workflow-panel">
      <div className="panel-kicker"><span className="panel-icon"><Mail size={18} /></span><span>SIGN IN</span></div>
      <h1>Sign in to LensPay</h1>
      <p>Access your private invoice drafts and payment history.</p>
      <form onSubmit={handleSubmit} className="auth-form">
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="field-input"><User size={16} /><input id="email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="field-input"><Lock size={16} /><input id="password" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></div>
        </div>
        {error && <p className="scanner-message" role="alert"><AlertCircle size={16} />{error}</p>}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} />
        </Button>
      </form>
      <p className="scanner-message" style={{ fontSize: 0.875, marginTop: 0.75 }}>
        Don't have an account? <Link href="/sign-up">Create an account</Link>
      </p>
      <p className="scanner-message" style={{ fontSize: 0.8, marginTop: 0.5 }}>
        Forgot your password? <Link href="/forgot-password">Password recovery</Link>
      </p>
    </section>
  );
}
