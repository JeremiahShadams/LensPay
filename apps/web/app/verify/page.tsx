import { VerifyClient } from '@/components/verify-client';

export const instant = false;

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[]; payload?: string | string[] }>;
}) {
  const params = await searchParams;
  const requestId = (Array.isArray(params.request) ? params.request[0] : params.request) ?? null;
  const payloadParam = (Array.isArray(params.payload) ? params.payload[0] : params.payload) ?? null;
  return <VerifyClient requestId={requestId} payloadParam={payloadParam} />;
}
