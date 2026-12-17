'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  FileCheck2,
  Fingerprint,
  Menu,
  ScanLine,
  ShieldCheck,
  Wallet,
  X,
  Check,
  CircleHelp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InvoiceScanner } from '@/components/qr-scanner';
import { parseLensPayQR } from '@/lib/qr';
import type { InvoiceRecord } from '@/lib/invoice-types';

const publicLinks = [
  { href: '/how-it-works', label: 'How it works' },
  { href: '/security', label: 'Security' },
  { href: '/developers', label: 'Developers' },
];

const workspaceLinks = [
  { href: '/app', label: 'Overview' },
  { href: '/app/invoices', label: 'Invoices' },
  { href: '/app/transactions', label: 'Transactions' },
  { href: '/app/settings', label: 'Settings' },
];

export function LensMark({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`inline-block lens-mark${small ? ' lens-mark-small' : ''}`}
      aria-hidden="true"
    >
      <span />
      <span />
      <span />
    </span>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const isWorkspace = pathname.startsWith('/app') || pathname === '/create';
  const links = isWorkspace ? workspaceLinks : publicLinks;

  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="LensPay home" onClick={() => setMenuOpen(false)}>
        <LensMark small />
        <span>lenspay</span>
      </Link>
      <nav className="main-nav" aria-label="Main navigation">
        {links.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={pathname === item.href ? 'nav-link active' : 'nav-link'}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <Link className="header-action" href="/create">
        Merchant workspace <ArrowUpRight size={15} />
      </Link>
      <button
        className="mobile-menu-toggle"
        type="button"
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        aria-controls="mobile-navigation"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      {menuOpen && (
        <nav className="mobile-nav" id="mobile-navigation" aria-label="Mobile navigation">
          {links.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
              {item.label}
            </Link>
          ))}
          {!isWorkspace && <Link href="/create" onClick={() => setMenuOpen(false)}>Merchant workspace</Link>}
          <Link href="/scan" onClick={() => setMenuOpen(false)}>Review an invoice</Link>
        </nav>
      )}
    </header>
  );
}

export function AppFrame({
  children,
  mode = 'brand',
}: {
  children: React.ReactNode;
  mode?: 'brand' | 'payment';
}) {
  return (
    <div className={`site-frame${mode === 'payment' ? ' payment' : ''}`}>
      <SiteHeader />
      {children}
      <footer className="site-footer">
        <Link href="/" className="footer-brand" aria-label="LensPay home">
          <LensMark small /> lenspay
        </Link>
        <span>Scan. Verify. Settle.</span>
        <nav aria-label="Footer navigation">
          <Link href="/contact">Contact</Link>
          <Link href="/legal/privacy">Privacy</Link>
          <Link href="/legal/terms">Terms</Link>
        </nav>
      </footer>
    </div>
  );
}

export type HomeContent = {
  title: string;
  description: string;
  eyebrow?: string;
  primaryCta?: string;
  secondaryCta?: string;
  merchantTitle?: string;
  merchantBody?: string;
  payerTitle?: string;
  payerBody?: string;
  trustTitle?: string;
  trustBody?: string;
};

export type HomeFaq = {
  slug: string;
  title: string;
  body: string;
};

export type HomeNetwork = {
  name: string;
  chainId: number;
  token: string;
  decimals: number;
};

export function LensField() {
  return (
    <div className="lens-field" role="img" aria-label="LensPay optical focus field illustration">
      <div className="lens-field-grid" />
      <div className="lens-orbit orbit-one" />
      <div className="lens-orbit orbit-two" />
      <div className="lens-orbit orbit-three" />
      <div className="lens-core"><LensMark /></div>
      <div className="lens-beam" />
      <div className="lens-label label-top"><span>PAYMENT DETAILS</span><span>IN FOCUS</span></div>
      <div className="lens-label label-bottom"><span className="signal-dot" /> REVIEW BEFORE YOU ACT <span>LP / PREVIEW</span></div>
      <div className="scan-corner corner-a" /><div className="scan-corner corner-b" /><div className="scan-corner corner-c" /><div className="scan-corner corner-d" />
      <div className="focus-card">
        <span className="focus-card-icon"><FileCheck2 size={16} /></span>
        <span><strong>Request details</strong><small>Reviewable, not yet verified</small></span>
        <ChevronDown size={15} />
      </div>
    </div>
  );
}

export function HomePage({
  content,
  faqs,
  intro,
  network,
}: {
  content: HomeContent;
  faqs: HomeFaq[];
  intro?: React.ReactNode;
  network: HomeNetwork;
}) {
  const process = [
    {
      number: '01',
      title: 'Scan',
      copy: 'Open a LensPay payment link or scan a merchant QR code.',
      icon: ScanLine,
      status: 'Decode only',
    },
    {
      number: '02',
      title: 'Verify',
      copy: 'The signed merchant request is checked server-side before any proposal.',
      icon: FileCheck2,
      status: 'Server-verified',
    },
    {
      number: '03',
      title: 'Authorize',
      copy: 'Approve the exact amount and asset, then pay through your wallet.',
      icon: Fingerprint,
      status: 'User approval',
    },
    {
      number: '04',
      title: 'Settle',
      copy: 'Verify the successful transaction and receive a receipt.',
      icon: Check,
      status: 'Settlement evidence',
    },
  ];

  return (
    <AppFrame>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" />{content.eyebrow || 'PRECISION IN MOTION'}</div>
            <h1>{content.title}</h1>
            <p className="hero-description">{content.description}</p>
            {intro && <div className="home-intro">{intro}</div>}
            <div className="hero-actions">
              <Link href="/create" className="button button-primary">
                {content.primaryCta || 'Create a payment request'} <ArrowRight size={17} />
              </Link>
              <Link href="/scan" className="button button-quiet">
                <ScanLine size={17} /> {content.secondaryCta || 'Review an invoice'}
              </Link>
            </div>
            <div className="hero-footnote"><ShieldCheck size={16} /><span>No payment is submitted from this preview.</span></div>
          </div>
          <div className="hero-visual-wrap">
            <LensField />
            <div className="visual-caption"><span>THE LENS FIELD</span><span>DETAILS, BROUGHT INTO FOCUS</span></div>
          </div>
          <div className="hero-index"><span>SCAN. VERIFY. SETTLE.</span><span>CLARITY BEFORE COMMITMENT</span></div>
        </section>

        <section className="process-section" id="how-it-works">
          <div className="section-intro">
            <div className="eyebrow"><span className="eyebrow-line" /> A MORE CONSIDERED FLOW</div>
            <h2>Four moments.<br /><span>Nothing assumed.</span></h2>
            <p>Each step should make the next decision clearer. Where an integration is missing, LensPay says so.</p>
            <Link className="inline-link" href="/how-it-works">Explore the flow <ArrowRight size={15} /></Link>
          </div>
          <div className="process-list">
            {process.map(({ number, title, copy, icon: Icon }) => (
              <div className="process-row" key={number}>
                <span className="process-number">{number}</span>
                <span className="process-icon"><Icon size={18} /></span>
                <div className="process-text"><h3>{title}</h3><p>{copy}</p></div>
                <ArrowUpRight className="process-arrow" size={17} />
              </div>
            ))}
          </div>
        </section>

        <section className="audience-section" aria-label="For merchants and payers">
          <article className="audience-card audience-merchant">
            <span className="audience-kicker">FOR MERCHANTS <ArrowUpRight size={14} /></span>
            <h2>{content.merchantTitle || 'A clearer request, from the start.'}</h2>
            <p>{content.merchantBody || 'Create a signed payment request for a supported Cardano test asset. Drafts are not signed or issued payment requests.'}</p>
            <Link className="inline-link" href="/create">Create a payment request <ArrowRight size={15} /></Link>
          </article>
          <article className="audience-card audience-payer">
            <span className="audience-kicker">FOR PAYERS <ArrowUpRight size={14} /></span>
            <h2>{content.payerTitle || 'Understand before you authorize.'}</h2>
            <p>{content.payerBody || 'Scan a merchant QR or photograph an invoice. The signed merchant request is verified server-side before you approve anything.'}</p>
            <Link className="inline-link" href="/scan">Review an invoice <ArrowRight size={15} /></Link>
          </article>
        </section>

        <section className="trust-section">
          <div className="trust-illustration" aria-hidden="true">
            <div className="trust-ring trust-ring-outer" /><div className="trust-ring trust-ring-inner" />
            <div className="trust-mark"><ShieldCheck size={24} /></div>
          </div>
          <div className="trust-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> TRUST, WITHOUT THE THEATRE</div>
            <h2>{content.trustTitle || 'Clarity before commitment.'}</h2>
            <p>{content.trustBody || 'OCR and QR output is untrusted evidence. Payment authority comes only from a verified, signed merchant request — and your own wallet approval.'}</p>
            <Link className="inline-link" href="/security">Read the security overview <ArrowRight size={15} /></Link>
          </div>
          <div className="capability-note"><span className="capability-dot" /> PAYMENT NETWORK <strong>{network.name}</strong><small>Chain {network.chainId} · {network.token} has {network.decimals} decimals; testnet only.</small></div>
        </section>

        <section className="faq-section" aria-labelledby="faq-heading">
          <div className="faq-intro"><div className="eyebrow"><span className="eyebrow-line" /> GOOD QUESTIONS</div><h2 id="faq-heading">Before you begin.</h2><p>What LensPay does today—and what still needs to be connected.</p></div>
          <div className="faq-list">
            {faqs.map((faq) => (
              <details className="faq-item" key={faq.slug}>
                <summary>{faq.title}<CircleHelp size={16} /></summary>
                <p>{faq.body}</p>
              </details>
            ))}
            {faqs.length === 0 && <p className="muted-note">More product answers will be published here.</p>}
          </div>
        </section>

        <section className="closing">
          <div className="closing-copy"><div className="eyebrow"><span className="eyebrow-line" /> START WITH THE DETAILS</div><h2>Make the next<br />payment make sense.</h2></div>
          <div className="closing-actions"><Link href="/create" className="button button-primary">Create a testnet request <ArrowRight size={17} /></Link><span>Private database drafts remain separate.</span></div>
        </section>
      </main>
    </AppFrame>
  );
}

const workflow: Record<string, { step: string; eyebrow: string; title: string; description: string; icon: React.ElementType; status: string }> = {
  scan: {
    step: '02', eyebrow: 'PAYER WORKSPACE', title: 'Scan or import an invoice',
    description: 'Use your camera where supported, upload a QR image, or paste an invoice link. Decoding does not verify authenticity.',
    icon: ScanLine, status: 'Decode only',
  },
  verify: {
    step: '03', eyebrow: 'INVOICE REVIEW', title: 'Verify payment request',
    description: 'The signed merchant request is checked server-side: signature, merchant, expiry, replay, network and asset.',
    icon: ShieldCheck, status: 'Server-verified',
  },
  propose: {
    step: '04', eyebrow: 'PAYMENT REVIEW', title: 'Authorize payment',
    description: 'Review the verified amount, recipient, asset and policy result before you approve in your wallet.',
    icon: Wallet, status: 'User approval',
  },
  receipt: {
    step: '05', eyebrow: 'SETTLEMENT RECORD', title: 'Verify settlement receipt',
    description: 'A receipt is confirmed only after the transaction succeeds and settlement evidence matches.',
    icon: FileCheck2, status: 'Receipt check',
  },
} as const;

const journeySteps = [
  { label: 'Scan', href: '/scan' },
  { label: 'Verify', href: '/verify' },
  { label: 'Authorize', href: '/propose' },
  { label: 'Settle', href: '/receipt' },
];

export function WorkflowPage({
  type,
  initialInvoices = [],
}: {
  type: keyof typeof workflow;
  initialInvoices?: InvoiceRecord[];
}) {
  const data = workflow[type];
  const Icon = data.icon;
  const [copied, setCopied] = useState(false);

  async function copyPageLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <AppFrame mode="payment">
      <main className="workflow-main">
        <div className="breadcrumb"><Link href="/">Overview</Link><span>/</span><span>{data.title}</span></div>
        <div className="workflow-heading">
          <div className="eyebrow"><span className="eyebrow-line" /> {data.eyebrow}</div>
          <div className="workflow-title-row">
            <div><h1>{data.title}</h1><p>{data.description}</p></div>
            <span className="workflow-step">{data.step}<span> / 05</span></span>
          </div>
        </div>
        <div className="workflow-layout">
          <section className="workflow-panel">
            <div className="panel-kicker">
              <span className="panel-icon"><Icon size={18} /></span>
              <span>CURRENT CAPABILITY</span>
              <span className="status-pill"><i /> {data.status}</span>
            </div>
            {type === 'scan' ? <InvoiceScanner /> : null}
            {type === 'verify' ? (
              <div className="status-content">
                <div className="status-emblem"><ShieldCheck size={25} /></div>
                <div className="status-copy"><span className="status-overline">Signed request required</span><h2>Paste or supply a signed payment request to verify it.</h2><p>Only a verified, signed merchant request authorizes a payment proposal. Decoded QR or OCR text alone is never trusted.</p></div>
              </div>
            ) : null}
            {type === 'propose' ? null : null}
            {type === 'receipt' ? null : null}
          </section>
          <aside className="workflow-aside">
            <div className="aside-heading"><span>THE PAYMENT JOURNEY</span><span>{data.step} — 05</span></div>
            <div className="aside-steps">
              {journeySteps.map((step, index) => (
                <Link key={step.href} href={step.href} className={`aside-step ${type === step.href.slice(1) ? 'current' : ''}`}>
                  <span className="aside-step-icon">{index + 1}</span><span>{step.label}</span><ArrowRight size={14} />
                </Link>
              ))}
            </div>
            <div className="aside-note"><ShieldCheck size={16} /><p>Payments happen only after your wallet confirms each transaction.</p></div>
            <div className="aside-links"><Link href="/create"><ArrowDownRight size={14} /> Create a payment request</Link><button type="button" onClick={copyPageLink}>{copied ? <Check size={14} /> : <ArrowUpRight size={14} />}{copied ? 'Page link copied' : 'Copy page link'}</button></div>
          </aside>
        </div>
      </main>
    </AppFrame>
  );
}
