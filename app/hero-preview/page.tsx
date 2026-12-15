import LandingPage from '@/components/landing';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Pratinjau hero — HRP Insight',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <LandingPage hero="skyline" />;
}
