import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { buildSync } from 'esbuild';

mkdirSync('.test-build', { recursive: true });
buildSync({
  entryPoints: ['lib/service.ts', 'lib/markdown.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: '.test-build',
  logLevel: 'silent',
});
const { createService } = await import('../.test-build/service.js');
const { renderMarkdown } = await import('../.test-build/markdown.js');

const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for (const file of readdirSync('drizzle').filter(name => name.endsWith('.sql')).sort()) {
  db.exec(readFileSync('drizzle/' + file, 'utf8'));
}
class Statement {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.sql, args); }
  async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
  async run() { return { success: true, meta: { changes: Number(db.prepare(this.sql).run(...this.args).changes) } }; }
}
const binding = {
  prepare: sql => new Statement(sql),
  batch: async statements => {
    db.exec('BEGIN');
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      db.exec('COMMIT');
      return results;
    }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  },
};
const storage = new Map();
const BUCKET = {
  put: async (key, bytes, meta) => storage.set(key, { bytes, meta }),
  get: async key => storage.has(key) ? { body: storage.get(key).bytes } : null,
  delete: async key => storage.delete(key),
  list: async ({ prefix = '' } = {}) => ({ objects: [...storage.keys()].filter(key => key.startsWith(prefix)).map(key => ({ key })), truncated: false }),
};
const DATA_KEY = 'b2'.repeat(32);
const APP_ORIGIN = 'https://blog.example';
const password = 'blog-testing-passphrase-7631';
const service = createService({ DB: binding, BUCKET, DATA_KEY, APP_ORIGIN, SETUP_MODE: 'owner-private' });
let cookie = '';
async function request(path, method = 'GET', body, options = {}) {
  const headers = {
    Origin: options.origin ?? APP_ORIGIN,
    'X-Hrportal-Request': '1',
    ...(options.cookie !== undefined ? { Cookie: options.cookie } : cookie ? { Cookie: cookie } : {}),
    ...(body instanceof FormData ? {} : body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.setup ? { 'oai-authenticated-user-id': 'trusted-owner' } : {}),
  };
  const response = await service(new Request(`${APP_ORIGIN}/api/${path}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
  }));
  let data;
  if (response.headers.get('content-type')?.includes('json')) data = await response.json();
  else data = await response.text();
  return { status: response.status, data, headers: response.headers };
}
const cookieOf = result => result.headers.get('set-cookie')?.split(';')[0] ?? '';

const postInput = overrides => ({
  title: 'Catatan riset dari lapangan',
  slug: '',
  excerpt: 'Ringkasan singkat untuk halaman blog.',
  content_md: '## Catatan\n\nIni adalah isi artikel contoh yang cukup panjang untuk lolos validasi.',
  author: 'Tim HRP',
  category: 'Catatan lapangan',
  tags: ['Contoh', 'Evaluasi'],
  status: 'draft',
  published_at: '2026-12-18',
  cover_media_id: null,
  ...overrides,
});

await test('private setup gates blog administration for admin and pimpinan', async () => {
  assert.equal((await request('blog/admin/posts', 'GET', undefined, { cookie: '' })).status, 401);
  const setup = await request('setup', 'POST', { username: 'owner', name: 'Pemilik', password }, { cookie: '', setup: true });
  assert.equal(setup.status, 200, JSON.stringify(setup.data));
  cookie = cookieOf(setup);
  assert.equal((await request('blog/admin/posts')).status, 200);
  const created = await request('members', 'POST', { username: 'pimpinan', name: 'Pimpinan', password, role: 'pimpinan' });
  assert.equal(created.status, 201, JSON.stringify(created.data));
  let pimpinanCookie = cookieOf(await request('login', 'POST', { username: 'pimpinan', password }, { cookie: '' }));
  pimpinanCookie = cookieOf(await request('account', 'POST', { current_password: password, password: password + '-new' }, { cookie: pimpinanCookie }));
  assert.equal((await request('blog/admin/posts', 'GET', undefined, { cookie: pimpinanCookie })).status, 200);
});

let publishedId = '';
await test('draft articles stay private until published', async () => {
  assert.deepEqual((await request('blog')).data.posts, []);
  const created = await request('blog/admin/posts', 'POST', postInput());
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const slug = created.data.post.slug;
  assert.equal(created.data.post.status, 'draft');
  assert.equal((await request(`blog/posts/${slug}`, 'GET', undefined, { cookie: '' })).status, 404);
  const published = await request(`blog/admin/posts/${created.data.post.id}/status`, 'POST', { status: 'published', published_at: '2026-12-18' });
  assert.equal(published.status, 200, JSON.stringify(published.data));
  publishedId = created.data.post.id;
  assert.equal(published.data.post.published_at, '2026-12-18');
  const publicList = await request('blog', 'GET', undefined, { cookie: '' });
  assert.equal(publicList.status, 200);
  assert.equal(publicList.data.total, 1);
  assert.equal(publicList.data.posts[0].slug, slug);
  assert.equal((await request(`blog/posts/${slug}`, 'GET', undefined, { cookie: '' })).status, 200);
});

await test('filters, reserved slugs, cross-origin writes, and sitemap only expose published posts', async () => {
  const second = await request('blog/admin/posts', 'POST', postInput({
    title: 'Panduan wawancara lapangan',
    excerpt: 'Contoh kedua untuk menguji pencarian dan tag.',
    category: 'Panduan riset',
    tags: ['Contoh', 'Metodologi'],
    status: 'published',
    published_at: '2026-12-19',
  }));
  assert.equal(second.status, 201, JSON.stringify(second.data));
  assert.equal((await request('blog/admin/posts', 'POST', postInput({ title: 'admin', slug: 'admin' }))).status, 400);
  assert.equal((await request('blog/admin/posts', 'POST', postInput({ title: 'Serangan' }), { origin: 'https://evil.example' })).status, 403);
  const search = await request('blog?q=wawancara', 'GET', undefined, { cookie: '' });
  assert.equal(search.data.total, 1);
  assert.equal(search.data.posts[0].slug, second.data.post.slug);
  const tag = await request('blog?tag=metodologi', 'GET', undefined, { cookie: '' });
  assert.equal(tag.data.total, 1);
  const sitemap = await request('blog/sitemap', 'GET', undefined, { cookie: '' });
  assert.equal(sitemap.data.posts.length, 2);
  assert.ok(sitemap.data.posts.every(post => post.published_at));
});

await test('blog cover uploads are attached, served only when published, and audited', async () => {
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 3]);
  const form = new FormData();
  form.set('file', new File([png], 'cover.png', { type: 'image/png' }));
  const uploaded = await request('blog/admin/media', 'POST', form);
  assert.equal(uploaded.status, 201, JSON.stringify(uploaded.data));
  const mediaId = uploaded.data.id;
  assert.equal((await request(`blog/media/${mediaId}`, 'GET', undefined, { cookie: '' })).status, 404);
  const updated = await request(`blog/admin/posts/${publishedId}`, 'PUT', postInput({
    title: 'Catatan riset dari lapangan',
    published_at: '2026-12-18',
    status: 'published',
    cover_media_id: mediaId,
  }));
  assert.equal(updated.status, 200, JSON.stringify(updated.data));
  assert.equal(updated.data.post.cover_url, `/api/blog/media/${mediaId}`);
  const served = await request(`blog/media/${mediaId}`, 'GET', undefined, { cookie: '' });
  assert.equal(served.status, 200);
  assert.match(served.headers.get('content-security-policy'), /sandbox/);
  assert.ok(db.prepare('SELECT COUNT(*) AS c FROM audit WHERE action=?').get('blog.media.upload').c >= 1);
});

await test('markdown renderer escapes raw HTML and unsafe targets', () => {
  const output = renderMarkdown('# Judul\n\n<script>alert(1)</script>\n\n[Klik](javascript:alert(1)) dan [Aman](https://example.com).\n\n![Gambar](/api/blog/media/abc-123)');
  assert.match(output, /<h1>Judul<\/h1>/);
  assert.doesNotMatch(output, /<script>/);
  assert.match(output, /&lt;script&gt;/);
  assert.doesNotMatch(output, /href="javascript:/);
  assert.match(output, /rel="noopener noreferrer"/);
  assert.match(output, /<img src="\/api\/blog\/media\/abc-123"/);
});
