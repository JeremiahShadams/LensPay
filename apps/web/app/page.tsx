import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen bg-[#f7f3e8] text-[#1a1a1a]">
      <header className="px-6 py-8">
        <h1 className="text-4xl font-bold tracking-tight">LensPay</h1>
        <p className="text-gray-600 mt-2 max-w-md">
          Camera-first visual payments. Scan a merchant QR code or photograph
          an invoice to verify, approve, and settle a stablecoin payment.
        </p>
      </header>

      <main className="max-w-xl mx-auto px-6 py-12">
        <section className="rounded-3xl bg-white p-10 shadow-sm border border-gray-200 text-center">
          <div className="w-20 h-20 bg-lime-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <span className="text-lime-700 text-4xl">📷</span>
          </div>
          <h2 className="text-2xl font-semibold mb-4">Scan or capture a payment request</h2>
          <p className="text-gray-600 mb-8 max-w-sm mx-auto">
            LensPay extracts the invoice details, verifies the merchant-signed
            request, and prepares a payment for your approval. No payment is
            made until you authorize it in your wallet.
          </p>
          <Link
            href="/capture"
            className="inline-flex items-center gap-2 bg-lime-600 hover:bg-lime-700 text-white px-8 py-4 rounded-2xl font-semibold text-lg shadow-md transition"
          >
            Scan / Upload Image
          </Link>
        </section>

        <section className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl bg-white p-6 shadow-sm border border-gray-200"
            >
              <h3 className="text-lg font-semibold mb-2">Step {i}</h3>
              <p className="text-gray-600 text-sm leading-relaxed">
                {i === 1
                  ? 'Scan a merchant QR code or photograph an invoice.'
                  : i === 2
                  ? 'Review verified merchant details and the spending policy.'
                  : 'Approve in your wallet and receive a receipt.'}
              </p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
