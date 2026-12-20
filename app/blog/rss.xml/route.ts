import { escapeXml, getBlogFeed } from '@/lib/blog-server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const base = new URL(request.url).origin;
  const { posts } = await getBlogFeed();
  const items = posts.map(post => {
    const link = `${base}/blog/${post.slug}`;
    const description = post.excerpt || `Baca ${post.title} di blog HRP.`;
    return [
      '<item>',
      `<title>${escapeXml(post.title)}</title>`,
      `<link>${escapeXml(link)}</link>`,
      `<guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `<pubDate>${new Date(`${post.published_at ?? post.created_at}T00:00:00Z`).toUTCString()}</pubDate>`,
      `<description>${escapeXml(description)}</description>`,
      post.author ? `<dc:creator>${escapeXml(post.author)}</dc:creator>` : '',
      ...post.tags.map(tag => `<category>${escapeXml(tag.name)}</category>`),
      '</item>',
    ].filter(Boolean).join('');
  }).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Blog HRP</title>
    <link>${escapeXml(base)}/blog</link>
    <description>Catatan riset, refleksi kegiatan, dan gagasan dari tim HRP.</description>
    <language>id-ID</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(`${base}/blog/rss.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
