import { HomePage } from '@/components/lenspay';

export default function Page() {
  return (
    <HomePage
      content={{
        title: 'Bring every payment into focus.',
        description:
          'Scan a merchant QR code or photograph an invoice. LensPay verifies the signed merchant request, prepares a policy-checked payment, and waits for your wallet authorization before anything is submitted.',
        eyebrow: 'PRECISION IN MOTION',
        primaryCta: 'Create a payment request',
        secondaryCta: 'Review an invoice',
        merchantTitle: 'A clearer request, from the start.',
        merchantBody: 'Create a signed payment request for a supported Cardano test asset. Drafts are not signed or issued payment requests.',
        payerTitle: 'Understand before you authorize.',
        payerBody: 'Scan a merchant QR or photograph an invoice. The signed merchant request is verified server-side before you approve anything.',
        trustTitle: 'Clarity before commitment.',
        trustBody: 'OCR and QR output is untrusted evidence. Payment authority comes only from a verified, signed merchant request — and your own wallet approval.',
      }}
      faqs={[]}
      network={{ name: 'Cardano Preprod', chainId: 1, token: 'tLovelace', decimals: 6 }}
    />
  );
}
