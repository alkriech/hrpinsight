import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PublicShell from '@/components/public-shell';
import { BlogPostView } from '@/components/blog-public';
import { getBlogDetail } from '@/lib/blog-server';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getBlogDetail(slug);
  if (!detail) return { title: 'Artikel tidak ditemukan', robots: { index: false, follow: false } };
  const { post } = detail;
  const description = post.excerpt || `Baca ${post.title} di blog HRP.`;
  const image = post.cover_url || '/images/logo-hrp.jpg';
  return {
    title: post.title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: 'article',
      locale: 'id_ID',
      title: post.title,
      description,
      url: `/blog/${post.slug}`,
      publishedTime: post.published_at ?? undefined,
      authors: [post.author],
      tags: post.tags.map(tag => tag.name),
      images: [{ url: image, alt: post.title }],
    },
    twitter: { card: 'summary_large_image', title: post.title, description, images: [image] },
  };
}

export default async function Page({ params }: PageProps) {
  const { slug } = await params;
  const detail = await getBlogDetail(slug);
  if (!detail) notFound();
  return (
    <PublicShell className="blog-shell">
      <BlogPostView post={detail.post} related={detail.related} />
    </PublicShell>
  );
}
