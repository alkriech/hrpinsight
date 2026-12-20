import { z } from 'zod';
import { readingMinutes } from './markdown';

export const BLOG_STATUSES = ['draft', 'published', 'archived'] as const;
export const BLOG_SLUG = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u;
export const RESERVED_BLOG_SLUGS = new Set(['admin', 'rss.xml', 'sitemap.xml', 'robots.txt']);

export const blogPostInput = z.object({
  title: z.string().trim().min(3, 'Judul minimal 3 karakter.').max(200, 'Judul maksimal 200 karakter.'),
  slug: z.preprocess(
    value => value === '' || value === null || value === undefined ? undefined : value,
    z.string().trim().min(1, 'Slug tidak boleh kosong.').max(140, 'Slug maksimal 140 karakter.').regex(BLOG_SLUG, 'Slug hanya boleh huruf, angka, dan tanda hubung.').optional(),
  ),
  excerpt: z.string().trim().max(320, 'Ringkasan maksimal 320 karakter.').default(''),
  content_md: z.string().trim().min(20, 'Isi artikel minimal 20 karakter.').max(200000, 'Isi artikel terlalu panjang.'),
  author: z.string().trim().min(1, 'Nama penulis wajib diisi.').max(120, 'Nama penulis maksimal 120 karakter.').default('Tim HRP'),
  category: z.string().trim().max(100, 'Kategori maksimal 100 karakter.').default(''),
  tags: z.array(z.string().trim().min(1).max(50)).max(12, 'Maksimal 12 tag.').default([]),
  status: z.enum(BLOG_STATUSES).default('draft'),
  published_at: z.string().trim().max(10, 'Tanggal terbit tidak valid.').default(''),
  cover_media_id: z.string().regex(/^[a-f0-9-]{36}$/i, 'Sampul tidak valid.').nullable().optional(),
});

export const blogStatusInput = z.object({
  status: z.enum(BLOG_STATUSES),
  published_at: z.string().trim().max(10).default(''),
});

const text = (value: unknown) => String(value ?? '');

export function slugify(value: string): string {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110) || 'artikel';
}

export async function uniqueBlogSlug(
  exists: (slug: string, currentId: string) => Promise<unknown>,
  base: string,
  currentId = '',
): Promise<string> {
  const root = slugify(base);
  let candidate = root;
  let suffix = 2;
  while (await exists(candidate, currentId)) {
    candidate = `${root}-${suffix++}`;
  }
  return candidate;
}

export type BlogFormatResult = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  author: string;
  category: { name: string; slug: string } | null;
  tags: { name: string; slug: string }[];
  cover_url: string;
  status: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  reading_minutes: number;
};

export function formatBlogPost(
  row: Record<string, unknown>,
  tagRows: Record<string, unknown>[] = [],
): BlogFormatResult {
  const coverId = text(row.cover_media_id);
  return {
    id: text(row.id),
    slug: text(row.slug),
    title: text(row.title),
    excerpt: text(row.excerpt),
    content_md: text(row.content_md),
    author: text(row.author) || 'Tim HRP',
    category: row.category_name ? { name: text(row.category_name), slug: text(row.category_slug) } : null,
    tags: tagRows
      .filter(tag => text(tag.post_id) === text(row.id))
      .map(tag => ({ name: text(tag.name), slug: text(tag.slug) })),
    cover_url: coverId ? `/api/blog/media/${encodeURIComponent(coverId)}` : '',
    status: text(row.status),
    published_at: row.published_at ? text(row.published_at) : null,
    created_at: text(row.created_at),
    updated_at: text(row.updated_at),
    reading_minutes: readingMinutes(text(row.content_md)),
  };
}
