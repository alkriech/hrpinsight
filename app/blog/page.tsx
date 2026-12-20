import type { Metadata } from 'next';
import PublicShell from '@/components/public-shell';
import { BlogList } from '@/components/blog-public';

export const metadata: Metadata = {
  title: 'Blog — cerita riset dari lapangan',
  description: 'Catatan riset, refleksi kegiatan, dan gagasan yang tumbuh dari pertanyaan lapangan di HRP.',
  alternates: {
    canonical: '/blog',
    types: { 'application/rss+xml': '/blog/rss.xml' },
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    title: 'Blog HRP',
    description: 'Catatan riset, refleksi kegiatan, dan gagasan dari tim HRP.',
    url: '/blog',
  },
};

type SearchParams = Promise<{ q?: string | string[]; tag?: string | string[] }>;

export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const first = (value?: string | string[]) => Array.isArray(value) ? value[0] ?? '' : value ?? '';
  return (
    <PublicShell className="blog-shell">
      <BlogList initialSearch={first(params.q)} initialTag={first(params.tag)} />
    </PublicShell>
  );
}
