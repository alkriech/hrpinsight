import type { Metadata } from 'next';
import LandingPage from '@/components/landing';

export const metadata: Metadata = {
  title: 'HRP Insight — Pengelolaan dan evaluasi pelatihan',
  description: 'Ajukan kegiatan, sampaikan saran dan masukan, serta kelola pelatihan dan evaluasi peserta di HRP Insight.',
};

export default function Page() {
  return <LandingPage hero="skyline" />;
}
