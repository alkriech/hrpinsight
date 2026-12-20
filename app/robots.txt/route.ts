export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const base = new URL(request.url).origin;
  const text = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /ajukan',
    'Disallow: /masukan',
    'Disallow: /isi/',
    'Disallow: /kelola-blog',
    'Disallow: /ringkasan',
    'Disallow: /kegiatan',
    'Disallow: /formulir',
    'Disallow: /laporan',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
  return new Response(text, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
