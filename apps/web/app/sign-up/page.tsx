'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Mail, User, Lock, AlertCircle, ArrowRight } from 'lucide-react';
import { auth } from '@/lib/auth';

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      await auth.register({ name, email, password });
      router.replace('/app');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Account creation failed. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="workflow-panel">
      <div className="panel-kicker"><span className="panel-icon"><User size={18} /></span><span>CREATE ACCOUNT</span></div>
      <h1>Create your account</h1>
      <p>Your saved invoices are private to this account.</p>
      <form onSubmit={handleSubmit} className="auth-form">
        <div className="field">
          <label htmlFor="name">Name</label>
          <div className="field-input"><User size={16} /><input id="name" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required /></div>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="field-input"><Mail size={16} /><input id="email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="field-input"><Lock size={16} /><input id="password" name="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required /></div>
        </div>
        {error && <p className="scanner-message" role="alert"><AlertCircle size={16} />{error}</p>}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? 'Creating account…' : 'Create account'} <ArrowRight size={15} />
        </Button>
      </form>
      <p className="scanner-message" style={{ fontSize: 0.875, marginTop: 0.75 }}>
        Already have an account? <Link href="/sign-in">Sign in</Link>
      </p>
    </section>
  );
}
