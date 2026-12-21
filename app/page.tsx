import type { Metadata } from 'next';
import LandingPage from '@/components/landing';
import { profileContent } from '@/content/profile';

export const metadata: Metadata = {
  title: 'HRP — HAFECS Research & Publication',
  description: profileContent.hero.description,
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: profileContent.brand.name,
    title: 'HRP — ' + profileContent.hero.title + profileContent.hero.accent,
    description: profileContent.hero.description,
    images: [{ url: '/images/logo-hrp.jpg', width: 600, height: 300, alt: profileContent.brand.logoAlt }],
  },
};

export default function Page() {
  return <LandingPage hero="skyline" />;
}
