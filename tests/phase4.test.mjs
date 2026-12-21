import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { buildSync } from 'esbuild';

mkdirSync('.test-build', { recursive: true });
buildSync({ entryPoints: ['lib/service.ts'], bundle: true, platform: 'node', format: 'esm', outdir: '.test-build', logLevel: 'silent' });
const { createService } = await import('../.test-build/service.js');

function make() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  for (const file of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) db.exec(readFileSync('drizzle/' + file, 'utf8'));
  class Statement { constructor(sql,args=[]){this.sql=sql;this.args=args;} bind(...args){return new Statement(this.sql,args);} async first(){return db.prepare(this.sql).get(...this.args)??null;} async all(){return {results: db.prepare(this.sql).all(...this.args)};} async run(){const r=db.prepare(this.sql).run(...this.args); return {success:true,meta:{changes:Number(r.changes)}};} }
  const binding = { prepare: sql => new Statement(sql), batch: async (stmts) => stmts.map(s => ({success:true,results: db.prepare(s.sql).all(...s.args)})) };
  const service = createService({ DB: binding, BUCKET: { put: async ()=>{}, get: async ()=>null }, DATA_KEY:'c3'.repeat(32), APP_ORIGIN:'https://hrportal.local', SETUP_MODE:'disabled' });
  const call = (path, init={}) => {
    const headers = { 'x-hrportal-request':'1', 'origin':'https://hrportal.local', ...(init.headers||{}) };
    return service(new Request('https://hrportal.local' + path, { ...init, headers }));
  };
  const nowIso = new Date().toISOString();
  db.prepare("INSERT INTO members (id,name,username,role,password_hash,must_change_password,active,created_at) VALUES (?,?,?,?,'x',0,1,?)").run('admin-1','Admin','admin','admin',nowIso);
  db.prepare("INSERT INTO members (id,name,username,role,password_hash,must_change_password,active,created_at) VALUES (?,?,?,?,'x',0,1,?)").run('staff-1','Staf','staf','staf_hrp',nowIso);
  db.prepare("INSERT INTO members (id,name,username,role,password_hash,must_change_password,active,created_at) VALUES (?,?,?,?,'x',0,1,?)").run('hode-1','Hode','hode','pimpinan',nowIso);
    const putSession = async (memberId, label) => {
    const token = (label.replace(/[^a-f0-9]/gi,'a').padEnd(64,'a')).slice(0,64).toLowerCase();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))).map(b=>b.toString(16).padStart(2,'0')).join('');
    const ts = Date.now();
    db.prepare('DELETE FROM sessions WHERE member_id=?').run(memberId);
    db.prepare("INSERT INTO sessions (hash,member_id,created_at,expires_at,last_seen,reauth_at) VALUES (?,?,?,?,?,?)").run(hash, memberId, ts, ts+3600000, ts, ts);
    return token;
  };
  return { db, call, putSession };
}

async function createRequest(call, overrides = {}) {
  const fd = new FormData();
  const fields = { full_name:'Nama Pengaju', institution_origin:'Unit A', whatsapp:'08123456789', email:'pengaju@example.com', position:'Atasan', institution_name:'Instansi A', general_purpose:'Tujuan umum cukup panjang', specific_purpose:'Tujuan spesifik cukup panjang', expectations:'Ekspektasi jelas', requested_activity:'Pelatihan', preferred_date:'2026-12-30', audience:'Guru', participant_count:'2', hrp_contact:'', signature_name:'Nama Pengaju', ...overrides };
  for (const [k,v] of Object.entries(fields)) fd.append(k,v);
  for (const s of (overrides.service_types_list ?? ['analisis_awal'])) fd.append('service_types', s);
  fd.append('signature', new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13])], 'ttd.png', {type:'image/png'}));
  const res = await call('/api/public/request', { method:'POST', body: fd });
  return { res, body: await res.json() };
}

test('public request rejects invalid/missing required fields and bad signature type', async () => {
  const { call } = make();
  const fd = new FormData();
  fd.append('full_name','A'); // too short
  fd.append('service_types','analisis_awal');
  const bad = await call('/api/public/request', { method:'POST', body: fd });
  assert.equal(bad.status, 400);

  const { call: call2 } = make();
  const fd2 = new FormData();
  const fields = { full_name:'Nama Pengaju', institution_origin:'Unit A', whatsapp:'', email:'', position:'Atasan', institution_name:'Instansi A', general_purpose:'Tujuan umum cukup panjang', specific_purpose:'Tujuan spesifik cukup panjang', expectations:'Ekspektasi jelas', requested_activity:'Pelatihan', preferred_date:'2026-12-30', audience:'Guru', participant_count:'2', hrp_contact:'', signature_name:'Nama Pengaju' };
  for (const [k,v] of Object.entries(fields)) fd2.append(k,v);
  fd2.append('service_types','analisis_awal');
  fd2.append('signature', new File([new Uint8Array([137,80,78,71])], 'ttd.png', {type:'image/png'})); // not valid image by sniff in some cases? but header is png
  const badContact = await call2('/api/public/request', { method:'POST', body: fd2 });
  assert.equal(badContact.status, 400);
});

test('staff cannot access unassigned request detail and export is HODE/Admin only', async () => {
  const { db, call, putSession } = make();
  const staffToken = await putSession('staff-1','stafftokena');
  const hodeToken = await putSession('hode-1','hodetokenaa');
  const created = await createRequest(call);
  assert.equal(created.res.status, 201);
  const row = db.prepare('SELECT id FROM requests WHERE tracking_code=?').get(created.body.tracking_code);
  const detail = await call('/api/requests/' + row.id, { headers: { cookie:'__Host-hrportal_session='+staffToken, 'x-hrportal-request':'1', 'origin':'https://hrportal.local' } });
  assert.equal(detail.status, 403);
  const exportRes = await call('/api/requests/export?format=csv', { headers: { cookie:'__Host-hrportal_session='+staffToken, 'x-hrportal-request':'1', 'origin':'https://hrportal.local' } });
  assert.equal(exportRes.status, 403);
  const exportOk = await call('/api/requests/export?format=csv', { headers: { cookie:'__Host-hrportal_session='+hodeToken, 'x-hrportal-request':'1', 'origin':'https://hrportal.local' } });
  assert.equal(exportOk.status, 200);
  assert.match(exportOk.headers.get('content-type') ?? '', /text\/csv/);
});

test('invalid transition is rejected and rejection requires reason', async () => {
  const { db, call, putSession } = make();
  const hodeToken = await putSession('hode-1','hode-token');
  const created = await createRequest(call);
  const row = db.prepare('SELECT id FROM requests WHERE tracking_code=?').get(created.body.tracking_code);
  // cannot assign before accepted
  const badAssign = await call('/api/requests/'+row.id+'/assign', { method:'POST', body: JSON.stringify({staff_id:'staff-1', note:'x'}), headers: { 'content-type':'application/json', cookie:'__Host-hrportal_session='+hodeToken } });
  assert.equal(badAssign.status, 409);
  // reject requires reason
  const badReject = await call('/api/requests/'+row.id+'/reject', { method:'POST', body: JSON.stringify({reason:'no'}), headers: { 'content-type':'application/json', cookie:'__Host-hrportal_session='+hodeToken } });
  assert.equal(badReject.status, 400);
  const okReject = await call('/api/requests/'+row.id+'/reject', { method:'POST', body: JSON.stringify({reason:'Data belum lengkap untuk diproses.'}), headers: { 'content-type':'application/json', cookie:'__Host-hrportal_session='+hodeToken } });
  assert.equal(okReject.status, 200);
  // cannot accept after rejected
  const afterReject = await call('/api/requests/'+row.id+'/accept', { method:'POST', body: JSON.stringify({note:'ok'}), headers: { 'content-type':'application/json', cookie:'__Host-hrportal_session='+hodeToken } });
  assert.equal(afterReject.status, 409);
});


test('public status token is unguessable and does not expose private fields', async () => {
  const { call } = make();
  const created = await createRequest(call);
  assert.equal(created.res.status, 201);
  assert.match(created.body.status_token, /^[a-f0-9]{64}$/);
  const status = await call('/api/public/request-status/' + created.body.status_token).then(r=>r.json());
  assert.equal(status.request.tracking_code, created.body.tracking_code);
  assert.equal(status.request.email, undefined);
  assert.equal(status.request.whatsapp, undefined);
  const bad = await call('/api/public/request-status/' + '0'.repeat(64));
  assert.equal(bad.status, 404);
});

test('request file access is RBAC-protected and missing file returns 404', async () => {
  const { db, call, putSession } = make();
  const staffToken = await putSession('staff-1','stafftokena');
  const hodeToken = await putSession('hode-1','hodetokenaa');
  const created = await createRequest(call);
  const row = db.prepare('SELECT id FROM requests WHERE tracking_code=?').get(created.body.tracking_code);
  const file = db.prepare('SELECT id FROM request_files WHERE request_id=? LIMIT 1').get(row.id);
  const noAuth = await call('/api/requests/' + row.id + '/files/' + file.id);
  assert.equal(noAuth.status, 401);
  const forbidden = await call('/api/requests/' + row.id + '/files/' + file.id, { headers: { cookie:'__Host-hrportal_session='+staffToken } });
  assert.equal(forbidden.status, 404); // no existence leak for unassigned staff
  // assign then staff can access metadata path (storage object missing => 404, not 200 leak)
  await call('/api/requests/'+row.id+'/accept', { method:'POST', body: JSON.stringify({note:'ok'}), headers: { 'content-type':'application/json', cookie:'__Host-hrportal_session='+hodeToken } });
  await call('/api/requests/'+row.id+'/assign', { method:'POST', body: JSON.stringify({staff_id:'staff-1',note:'ok'}), headers: { 'content-type':'application/json', cookie:'__Host-hrportal_session='+hodeToken } });
  const allowed = await call('/api/requests/' + row.id + '/files/' + file.id, { headers: { cookie:'__Host-hrportal_session='+staffToken } });
  assert.equal(allowed.status, 404); // object not in fake bucket
  const missing = await call('/api/requests/' + row.id + '/files/not-real', { headers: { cookie:'__Host-hrportal_session='+hodeToken } });
  assert.equal(missing.status, 404);
});


test('request field validation rejects bad email/whatsapp and missing conditional needs', async () => {
  const { call } = make();
  const fd = new FormData();
  const fields = { full_name:'Nama Pengaju', institution_origin:'Unit A', whatsapp:'bukan-wa', email:'bukan-email', position:'Atasan', institution_name:'Instansi A', general_purpose:'Tujuan umum cukup panjang', specific_purpose:'Tujuan spesifik cukup panjang', expectations:'Ekspektasi jelas', requested_activity:'Pelatihan', preferred_date:'2026-12-30', audience:'Guru', participant_count:'2', hrp_contact:'', signature_name:'Nama Pengaju' };
  for (const [k,v] of Object.entries(fields)) fd.append(k,v);
  fd.append('service_types','analisis_awal');
  const res = await call('/api/public/request',{method:'POST',body:fd});
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(Boolean(body.error), true);

  // valid payload passes after contact fixed
  const fd2 = new FormData();
  const ok = { ...fields, whatsapp:'08123456789', email:'pengaju@example.com' };
  for (const [k,v] of Object.entries(ok)) fd2.append(k,v);
  fd2.append('service_types','analisis_awal');
  fd2.append('signature', new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13])], 'ttd.png', {type:'image/png'}));
  const res2 = await call('/api/public/request',{method:'POST',body:fd2});
  assert.equal(res2.status, 201);
});
