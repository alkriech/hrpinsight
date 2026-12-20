import { escapeXml, getBlogSitemap } from '@/lib/blog-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const base = new URL(request.url).origin;
  const today = new Date().toISOString().slice(0, 10);
  const staticPaths = ['/', '/insight', '/blog'];
  const { posts } = await getBlogSitemap();
  const urls = [
    ...staticPaths.map(path => ({
      location: `${base}${path}`,
      lastmod: today,
      priority: path === '/' ? '1.0' : '0.7',
    })),
    ...posts.map(post => ({
      location: `${base}/blog/${post.slug}`,
      lastmod: String(post.updated_at ?? post.published_at ?? today).slice(0, 10),
      priority: '0.6',
    })),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${escapeXml(url.location)}</loc><lastmod>${escapeXml(url.lastmod)}</lastmod><changefreq>weekly</changefreq><priority>${url.priority}</priority></url>`).join('\n')}
</urlset>`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
