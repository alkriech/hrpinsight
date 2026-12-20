import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { buildSync } from 'esbuild';

mkdirSync('.test-build', { recursive: true });
buildSync({ entryPoints: ['lib/service.ts', 'lib/request-fields.ts'], bundle: true, platform: 'node', format: 'esm', outdir: '.test-build', logLevel: 'silent' });
const { createService } = await import('../.test-build/service.js');
const { publicRequestSchema, canTransitionRequest } = await import('../.test-build/request-fields.js');

const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) db.exec(readFileSync('drizzle/' + file, 'utf8'));
class Statement { constructor(sql,args=[]){this.sql=sql;this.args=args;} bind(...args){return new Statement(this.sql,args);} async first(){return db.prepare(this.sql).get(...this.args)??null;} async all(){return {results: db.prepare(this.sql).all(...this.args)};} async run(){const r=db.prepare(this.sql).run(...this.args); return {success:true,meta:{changes:Number(r.changes)}};} }
const bucket = new Map();
const binding = { prepare: sql => new Statement(sql), batch: async (stmts) => stmts.map(s => ({success:true,results: db.prepare(s.sql).all(...s.args)})) };
const service = createService({ DB: binding, BUCKET: { put: async (k,v)=>{bucket.set(k,v);}, get: async (k)=> bucket.has(k)?{body:bucket.get(k),httpMetadata:{contentType:'image/png'}}:null }, DATA_KEY:'c3'.repeat(32), APP_ORIGIN:'https://hrportal.local', SETUP_MODE:'disabled' });
const call = (path, init={}) => service(new Request('https://hrportal.local' + path, { headers: { 'x-hrportal-request':'1', 'origin':'https://hrportal.local', ...(init.headers||{}) }, ...init }));

test('public request schema requires email or whatsapp and signature name', () => {
  const base = { hp:'', full_name:'A B', institution_origin:'Inst', whatsapp:'', email:'', position:'Staf', institution_name:'Inst', general_purpose:'Tujuan umum cukup panjang', specific_purpose:'Tujuan spesifik cukup panjang', expectations:'Harapan', requested_activity:'Pelatihan', preferred_date:'2026-12-30', audience:'Guru', participant_count:10, service_types:['post_test'], hrp_contact:'', signature_name:'A B' };
  assert.equal(publicRequestSchema.safeParse(base).success, false);
  assert.equal(publicRequestSchema.safeParse({ ...base, email:'a@b.com' }).success, true);
});

test('request state machine allows expected transitions only', () => {
  assert.equal(canTransitionRequest('DIAJUKAN','DITINJAU'), true);
  assert.equal(canTransitionRequest('DIAJUKAN','SELESAI'), false);
  assert.equal(canTransitionRequest('DITERIMA','DITUGASKAN'), true);
  assert.equal(canTransitionRequest('DITOLAK','DITERIMA'), false);
});

test('public request stores request, status token, files and service items', async () => {
  const fd = new FormData();
  const fields = { full_name:'Nama Pengaju', institution_origin:'Unit A', whatsapp:'08123456789', email:'pengaju@example.com', position:'Atasan', institution_name:'Instansi A', general_purpose:'Tujuan umum cukup panjang', specific_purpose:'Tujuan spesifik cukup panjang', expectations:'Ekspektasi jelas', requested_activity:'Pelatihan Kepemimpinan', preferred_date:'2026-12-30', audience:'Guru', participant_count:'25', hrp_contact:'Bu HRP', signature_name:'Nama Pengaju' };
  for (const [k,v] of Object.entries(fields)) fd.append(k,v);
  fd.append('service_types','pre_post_test');
  fd.append('service_types','laporan_evaluasi');
  fd.append('signature', new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13])], 'ttd.png', {type:'image/png'}));
  const res = await call('/api/public/request', { method:'POST', body: fd });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.match(data.tracking_code, /^HRP-\d{4}-\d{4}$/);
  assert.ok(data.status_token);
  assert.ok(String(data.status_url).includes(data.status_token));

  const row = db.prepare('SELECT * FROM requests WHERE tracking_code=?').get(data.tracking_code);
  assert.equal(row.status, 'DIAJUKAN');
  assert.equal(row.email, 'pengaju@example.com');
  const files = db.prepare('SELECT kind FROM request_files WHERE request_id=? ORDER BY kind').all(row.id);
  assert.deepEqual(files.map(f=>f.kind), ['signature']);
  const items = db.prepare('SELECT kind,pair_key FROM service_items WHERE request_id=? ORDER BY kind').all(row.id);
  assert.equal(items.length, 3);
  const pairKeys = items.filter(i=>i.kind==='pre_test' || i.kind==='post_test').map(i=>i.pair_key);
  assert.equal(pairKeys[0], pairKeys[1]);
  assert.ok(pairKeys[0]);
});
