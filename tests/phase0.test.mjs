import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { buildSync } from 'esbuild';

mkdirSync('.test-build', { recursive: true });
buildSync({
  entryPoints: ['lib/service.ts', 'lib/security.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outdir: '.test-build',
  logLevel: 'silent',
});
const { createService } = await import('../.test-build/service.js');

const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
  db.exec(readFileSync('drizzle/' + file, 'utf8'));
}
class Statement {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.sql, args); }
  async first() { return db.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: db.prepare(this.sql).all(...this.args) }; }
  async run() { const result = db.prepare(this.sql).run(...this.args); return { success: true, meta: { changes: Number(result.changes) } }; }
}
const binding = {
  prepare: sql => new Statement(sql),
  batch: async statements => {
    db.exec('BEGIN');
    try {
      const result = [];
      for (const statement of statements) result.push(await statement.run());
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  },
};
const BUCKET = {
  put: async () => undefined,
  get: async () => null,
  delete: async () => true,
  list: async () => ({ objects: [], truncated: false }),
};
const DATA_KEY = 'c3'.repeat(32);
const configuredOrigin = 'https://configured.example';
const publicOrigin = 'https://hrportal.example';
const service = createService({ DB: binding, BUCKET, DATA_KEY, APP_ORIGIN: configuredOrigin, SETUP_MODE: 'disabled' });
const validRequest = () => ({
  hp: '',
  name: 'Nama Penguji',
  unit: 'Unit Uji',
  position: 'Staf',
  contact: 'uji@example.com',
  topic: 'Pelatihan analisis data',
  participant_count: 12,
  preferred_date: '2026-12-28',
  reason: 'Uji alur pengajuan kegiatan setelah perbaikan produksi.',
});
async function post(path, body, { origin = publicOrigin, url = publicOrigin, customHeader = true } = {}, svc = service) {
  const headers = { 'Content-Type': 'application/json', Origin: origin };
  if (customHeader) headers['X-Hrportal-Request'] = '1';
  const response = await svc(new Request(`${url}/api/${path}`, { method: 'POST', headers, body: JSON.stringify(body) }));
  return { status: response.status, data: await response.json(), headers: response.headers };
}

await test('public request succeeds on the actual request origin even when APP_ORIGIN is stale', async () => {
  const result = await post('public/request', validRequest());
  assert.equal(result.status, 201, JSON.stringify(result.data));
  assert.match(result.data.tracking_code, /^HRP-\d{4}-\d{4,}$/);
  const row = db.prepare('SELECT tracking_code, status FROM activity_requests WHERE tracking_code=?').get(result.data.tracking_code);
  assert.equal(row.status, 'new');
  assert.equal(row.tracking_code, result.data.tracking_code);
  assert.match(result.headers.get('cache-control'), /no-store/);
});

await test('cross-origin writes and missing custom header are still rejected', async () => {
  assert.equal((await post('public/request', validRequest(), { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post('public/request', validRequest(), { customHeader: false })).status, 403);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM activity_requests').get().c, 1);
});

await test('invalid request returns a friendly validation error without storing data', async () => {
  const result = await post('public/request', { ...validRequest(), name: 'A' });
  assert.equal(result.status, 400);
  assert.match(result.data.error, /Nama minimal 2 karakter/);
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM activity_requests').get().c, 1);
});

await test('database failure returns the exact friendly submission error', async () => {
  const failing = createService({
    DB: { prepare: binding.prepare, batch: async () => { throw new Error('D1 write failed'); } },
    BUCKET,
    DATA_KEY,
    APP_ORIGIN: configuredOrigin,
    SETUP_MODE: 'disabled',
  });
  const result = await post('public/request', { ...validRequest(), name: 'Nama Gagal' }, {}, failing);
  assert.equal(result.status, 503);
  assert.equal(result.data.error, 'Pengajuan gagal dikirim, coba lagi.');
});

await test('public feedback gets its own tracking code', async () => {
  const result = await post('public/feedback', {
    hp: '',
    name: 'Penguji',
    contact: 'uji@example.com',
    training: 'Pelatihan uji',
    message: 'Masukan uji untuk halaman sukses dan kode pelacakan.',
  });
  assert.equal(result.status, 201, JSON.stringify(result.data));
  assert.match(result.data.tracking_code, /^MAS-\d{4}-\d{4,}$/);
  assert.ok(db.prepare('SELECT 1 FROM public_feedback WHERE tracking_code=?').get(result.data.tracking_code));
});
