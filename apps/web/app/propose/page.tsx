import { ProposeClient } from '@/components/propose-client';

export const instant = false;

export default async function ProposePage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[] }>;
}) {
  const params = await searchParams;
  const requestId = (Array.isArray(params.request) ? params.request[0] : params.request) ?? null;
  return <ProposeClient requestId={requestId} />;
}
