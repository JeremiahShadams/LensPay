import { ReceiptClient } from '@/components/receipt-client';

export const instant = false;

export default async function ReceiptPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[]; tx?: string | string[] }>;
}) {
  const params = await searchParams;
  const requestId = (Array.isArray(params.request) ? params.request[0] : params.request) ?? null;
  const transactionHash = (Array.isArray(params.tx) ? params.tx[0] : params.tx) ?? null;
  return <ReceiptClient requestId={requestId} transactionHash={transactionHash} />;
}
