import { cache } from 'react';
import { env } from 'cloudflare:workers';
import { createService, type AppEnv } from './service';

export type PublicBlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  author: string;
  cover_url: string;
  status: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  reading_minutes: number;
  category: { name: string; slug: string } | null;
  tags: { name: string; slug: string }[];
};

type BlogDetail = { post: PublicBlogPost; related: PublicBlogPost[] };

async function dispatch(path: string): Promise<unknown> {
  const service = createService(env as unknown as AppEnv);
  const response = await service(new Request(`https://hrportal.local/api/${path}`));
  if (!response.ok) return null;
  return await response.json();
}

export const getBlogDetail = cache(async (slug: string): Promise<BlogDetail | null> => {
  const data = await dispatch(`blog/posts/${encodeURIComponent(slug)}`) as BlogDetail | null;
  return data?.post ? { post: data.post, related: data.related ?? [] } : null;
});

export async function getBlogFeed(): Promise<{ posts: PublicBlogPost[] }> {
  const data = await dispatch('blog/posts?limit=24') as { posts?: PublicBlogPost[] } | null;
  return { posts: data?.posts ?? [] };
}

export async function getBlogSitemap(): Promise<{ posts: { slug: string; updated_at: string; published_at: string }[] }> {
  const data = await dispatch('blog/sitemap') as { posts?: { slug: string; updated_at: string; published_at: string }[] } | null;
  return { posts: data?.posts ?? [] };
}

export function escapeXml(value: string): string {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
  }[character] ?? character));
}
