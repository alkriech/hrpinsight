import { RequestStatusPage } from '@/components/request-status';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <RequestStatusPage token={token} />;
}
