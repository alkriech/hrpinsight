import type { Metadata } from 'next';
import './globals.css';

const siteUrl = process.env.APP_URL ?? 'https://hrportal.hafecs-hrp.workers.dev';
const title = 'HRP — HAFECS Research & Publication';
const description = 'Riset dan publikasi yang mengubah pertanyaan lapangan menjadi bukti untuk keputusan.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: '%s | HRP' },
  description,
  applicationName: 'HRP Insight',
  robots: { index: true, follow: true },
  referrer: 'no-referrer',
  icons: { icon: '/favicon.svg' },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'HRP',
    url: siteUrl,
    title,
    description,
    images: [{ url: '/images/logo-hrp.jpg', alt: 'Logo HRP' }],
  },
  twitter: { card: 'summary_large_image', title, description },
};

export default function RootLayout({ children }: Readonly<{
  children: React.ReactNode;
}>) {
  return <html lang="id"><body>{children}</body></html>;
}
