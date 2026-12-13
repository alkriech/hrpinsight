import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,mkdirSync} from 'node:fs';
import {buildSync} from 'esbuild';
mkdirSync('.test-build',{recursive:true});
buildSync({entryPoints:['lib/service.ts','lib/domain.ts','lib/security.ts','lib/totp.ts'],bundle:true,platform:'node',format:'esm',outdir:'.test-build',logLevel:'silent'});
const {createService,detectMedia,clipSearchTerm,redactPii}=await import('../.test-build/service.js');
const {cleanQuestions,computeScore,validateAnswers,csvCell,splitPages}=await import('../.test-build/domain.js');
const {encrypt,decrypt,contentSecurityPolicy,secureResponse}=await import('../.test-build/security.js');
const {totpCode,totpCounter}=await import('../.test-build/totp.js');
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+file,'utf8'));
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args;}bind(...args){return new Statement(this.sql,args);}async first(){return db.prepare(this.sql).get(...this.args)??null;}async all(){return {results:db.prepare(this.sql).all(...this.args)};}async run(){const r=db.prepare(this.sql).run(...this.args);return {success:true,meta:{changes:Number(r.changes)}};}}
const binding={prepare:sql=>new Statement(sql),batch:async statements=>{db.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}};
const storage=new Map();const BUCKET={put:async(key,bytes,meta)=>storage.set(key,{bytes,meta}),get:async key=>storage.has(key)?{body:storage.get(key).bytes}:null,delete:async key=>storage.delete(key),list:async({prefix=''}={})=>({objects:[...storage.keys()].filter(k=>k.startsWith(prefix)).sort().map(key=>({key})),truncated:false})};
const DATA_KEY='b2'.repeat(32),APP_ORIGIN='https://hrportal.test',SETUP_CODE='correct-horse-battery-staple';
const mk=env=>createService({DB:binding,BUCKET,DATA_KEY,APP_ORIGIN,...env});
const service=mk({SETUP_MODE:'code',SETUP_CODE});
const password='private-testing-passphrase-7631';
async function call(svc,path,method='GET',body,{cookie,headers}={}){const h={'Origin':APP_ORIGIN,'X-Hrportal-Request':'1',...(cookie?{Cookie:cookie}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...(headers??{})};const r=await svc(new Request(APP_ORIGIN+'/api/'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)}));const data=r.headers.get('content-type')?.includes('json')?await r.json():await r.text();return {status:r.status,data,res:r};}
const request=(path,method,body,o)=>call(service,path,method,body,o);
const cookieOf=r=>r.res.headers.get('set-cookie').split(';')[0];
const q=(id,type,label,options=[])=>({id,type,label,options,help:'',required:true,scale:5,allowOther:false,scored:false,multiCorrect:[],weight:1});
let admin='';

await test('setup works without platform headers only in code mode with a strong setup code',async()=>{
  const s=await request('session');assert.equal(s.data.needs_setup,true);assert.equal(s.data.setup_code_required,true);
  assert.equal((await call(mk({SETUP_MODE:'code'}),'setup','POST',{username:'owner',name:'Pemilik',password,setup_code:SETUP_CODE})).status,503);
  assert.equal((await call(mk({SETUP_MODE:'code',SETUP_CODE:'short'}),'setup','POST',{username:'owner',name:'Pemilik',password,setup_code:'short'})).status,503);
  assert.equal((await call(mk({SETUP_MODE:'disabled',SETUP_CODE}),'setup','POST',{username:'owner',name:'Pemilik',password,setup_code:SETUP_CODE})).status,403);
  assert.equal((await request('setup','POST',{username:'owner',name:'Pemilik',password,setup_code:'wrong-code-wrong-code'})).status,403);
  const weak=await request('setup','POST',{username:'owner',name:'Pemilik',password:'Short1!aaa',setup_code:SETUP_CODE});assert.equal(weak.status,400);assert.match(weak.data.error,/12 karakter/);
  const ok=await request('setup','POST',{username:'owner',name:'Pemilik',password,setup_code:SETUP_CODE});assert.equal(ok.status,200,JSON.stringify(ok.data));admin=cookieOf(ok);
  assert.equal((await request('setup','POST',{username:'again',name:'X',password,setup_code:SETUP_CODE})).status,409);
});

await test('landing links must be http(s): javascript: URLs are rejected and never served',async()=>{
  const base={name:'HRP Insight',retention_days:365,privacy_contact:'',privacy_notice:'x'.repeat(40)};
  const bad=await request('settings','PUT',{...base,landing_request_url:'javascript:alert(document.cookie)'},{cookie:admin});assert.equal(bad.status,400);
  assert.equal((await request('settings','PUT',{...base,landing_feedback_url:'data:text/html,<script>1</script>'},{cookie:admin})).status,400);
  assert.equal((await request('settings','PUT',{...base,landing_request_url:'https://example.com/ajukan',landing_feedback_url:''},{cookie:admin})).status,200);
  assert.equal((await request('public/landing')).data.request_url,'https://example.com/ajukan');
  db.prepare("UPDATE workspace SET landing_request_url='javascript:alert(1)' WHERE id='hrportal'").run(); // legacy / tampered row
  assert.equal((await request('public/landing')).data.request_url,'');
});

await test('password policy: 12+ chars, not the username, not unchanged',async()=>{
  const short=await request('members','POST',{username:'shorty',name:'S',password:'abc12345',role:'staf_hrp'},{cookie:admin});assert.equal(short.status,400);
  assert.equal((await request('members','POST',{username:'usernameuser',name:'S',password:'usernameuser',role:'staf_hrp'},{cookie:admin})).status,400);
  assert.equal((await request('members','POST',{username:'staff1',name:'Staf Satu',password:'temp-password-001',role:'staf_hrp'},{cookie:admin})).status,201);
  let l=await request('login','POST',{username:'staff1',password:'temp-password-001'});assert.equal(l.status,200);const c=cookieOf(l);
  const same=await request('account','POST',{current_password:'temp-password-001',password:'temp-password-001'},{cookie:c});assert.equal(same.status,400);assert.match(same.data.error,/sama/);
  const asName=await request('account','POST',{current_password:'temp-password-001',password:'staff1'},{cookie:c});assert.equal(asName.status,400);
  assert.equal((await request('account','POST',{current_password:'temp-password-001',password:'a-brand-new-secret-1'},{cookie:c})).status,200);
});

await test('admins cannot edit or reset their own account through the member endpoints',async()=>{
  const me=(await request('session',undefined,undefined,{cookie:admin})).data.user.id;
  assert.equal((await request('members/'+me,'PUT',{role:'staf_hrp',active:true},{cookie:admin})).status,403);
  assert.equal((await request('members/'+me+'/password','PUT',{password:'another-secret-0001'},{cookie:admin})).status,403);
});

let tid='',fid='',tmpl='';
async function loginStaff(username,pw){const l=await request('login','POST',{username,password:pw});assert.equal(l.status,200,JSON.stringify(l.data));return cookieOf(l);}
await test('templates: only the creator or an admin can delete; form from a template starts at version 1',async()=>{
  assert.equal((await request('members','POST',{username:'staff2',name:'Staf Dua',password:'temp-password-002',role:'staf_hrp'},{cookie:admin})).status,201);
  let c2=await loginStaff('staff2','temp-password-002');c2=cookieOf(await request('account','POST',{current_password:'temp-password-002',password:'second-new-secret-2'},{cookie:c2}));
  const c1=await loginStaff('staff1','a-brand-new-secret-1');
  const mkT=await request('templates','POST',{title:'Template A',type:'evaluasi',questions:[q('a','short_text','Nama')]},{cookie:c1});assert.equal(mkT.status,201);tmpl=mkT.data.id;
  assert.equal((await request('templates/'+tmpl,'DELETE',undefined,{cookie:c2})).status,403);
  const t=await request('trainings','POST',{name:'Pelatihan A',program:'IHT',status:'Rencana',details:{}},{cookie:admin});tid=t.data.id;
  const f=await request('trainings/'+tid+'/forms','POST',{title:'Dari template',type:'evaluasi',template_id:tmpl},{cookie:admin});assert.equal(f.status,201);fid=f.data.id;
  assert.equal((await request('forms/'+fid,undefined,undefined,{cookie:admin})).data.form.version,1);
  assert.equal((await request('templates/'+tmpl,'DELETE',undefined,{cookie:c1})).status,200);
});

await test('optimistic-lock fields are required instead of crashing the database layer',async()=>{
  const f=(await request('forms/'+fid,undefined,undefined,{cookie:admin})).data.form;
  const noRev=await request('forms/'+fid,'PUT',{title:f.title,description:'',questions:f.questions,pair_question_id:null,expires_at:null},{cookie:admin});assert.equal(noRev.status,400);
  const tr=(await request('trainings/'+tid,undefined,undefined,{cookie:admin})).data.training;
  const noVer=await request('trainings/'+tid,'PUT',{name:tr.name,program:tr.program,status:tr.status,details:{}},{cookie:admin});assert.equal(noVer.status,400);
  const dupIds=await request('trainings/'+tid+'/members','PUT',{member_ids:[]},{cookie:admin});assert.equal(dupIds.status,200);
});

await test('CSV export shows "Lainnya: ..." instead of the internal marker',async()=>{
  let f=(await request('forms/'+fid,undefined,undefined,{cookie:admin})).data.form;
  const qs=[{...q('one','single_choice','Pilih',['A','B']),allowOther:true}];
  assert.equal((await request('forms/'+fid,'PUT',{title:f.title,description:'',questions:qs,pair_question_id:null,expires_at:null,revision:f.revision},{cookie:admin})).status,200);
  assert.equal((await request('forms/'+fid+'/status','POST',{status:'published'},{cookie:admin})).status,200);
  f=(await request('forms/'+fid,undefined,undefined,{cookie:admin})).data.form;
  const sub=await request('public/'+fid+'/responses','POST',{revision:f.revision,request_id:crypto.randomUUID(),consent:true,answers:{one:'__other__:Ide sendiri'}},{headers:{Authorization:'Bearer '+f.share_code}});assert.equal(sub.status,201,JSON.stringify(sub.data));
  const empty=await request('public/'+fid+'/responses','POST',{revision:f.revision,request_id:crypto.randomUUID(),consent:true,answers:{one:'__other__:  '}},{headers:{Authorization:'Bearer '+f.share_code}});assert.equal(empty.status,400);assert.match(empty.data.error,/Lainnya/);
  const csv=await call(service,'forms/'+fid+'/export','POST',{},{cookie:admin});assert.equal(csv.status,200);
  assert.match(csv.data,/Lainnya: Ide sendiri/);assert.doesNotMatch(csv.data,/__other__/);
});

await test('wrong authenticator codes count toward the login lockout',async()=>{
  const {generateTotpSecret}=await import('../.test-build/totp.js');
  const secret=generateTotpSecret();const n=Math.floor(Date.now()/30000);
  assert.equal((await request('members','POST',{username:'mfauser',name:'MFA',password:'temp-password-003',role:'staf_hrp'},{cookie:admin})).status,201);
  let c=await loginStaff('mfauser','temp-password-003');c=cookieOf(await request('account','POST',{current_password:'temp-password-003',password:'mfa-new-secret-3'},{cookie:c}));
  assert.equal((await request('mfa/enable','POST',{secret,otp:await totpCode(secret,n)},{cookie:c})).status,200);
  let last;for(let i=0;i<7;i++)last=await request('login','POST',{username:'mfauser',password:'mfa-new-secret-3',otp:'000000'},{headers:{'cf-connecting-ip':'203.0.113.9'}});
  assert.equal(last.status,429);
  const ok=await request('login','POST',{username:'mfauser',password:'mfa-new-secret-3',otp:await totpCode(secret,n+1)},{headers:{'cf-connecting-ip':'198.51.100.7'}});
  assert.equal(ok.status,200,'a different IP is not locked out by one attacker');
});

await test('media keeps its own sandbox CSP (worker must not overwrite it)',async()=>{
  const src=readFileSync('worker/index.ts','utf8');assert.match(src,/applySecurityHeaders/);
  const media=secureResponse(new Response('x',{headers:{'Content-Security-Policy':"default-src 'none'; sandbox"}}),'https://hrp.example.com/');
  assert.equal(media.headers.get('content-security-policy'),"default-src 'none'; sandbox");
});

await test('security headers enforce a strict CSP and upgrade HTTPS only',async()=>{
  const http=contentSecurityPolicy('http://localhost:5173/'),https=contentSecurityPolicy('https://hrp.example.com/');
  for(const policy of [http,https]){
    assert.match(policy,/default-src 'self'/);
    assert.match(policy,/object-src 'none'/);
    assert.match(policy,/frame-ancestors 'none'/);
    assert.match(policy,/frame-src 'none'/);
    assert.match(policy,/base-uri 'none'/);
    assert.match(policy,/form-action 'self'/);
    assert.match(policy,/worker-src 'self'/);
    assert.doesNotMatch(policy,/unsafe-eval/);
  }
  assert.doesNotMatch(http,/upgrade-insecure-requests/);
  assert.match(https,/upgrade-insecure-requests/);
  const r=await request('health');
  assert.equal(r.res.headers.get('x-frame-options'),'DENY');
  assert.match(r.res.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.equal(r.res.headers.get('x-content-type-options'),'nosniff');
});

await test('search terms are clipped to a D1-safe byte length',async()=>{
  assert.equal(Buffer.byteLength(clipSearchTerm('a'.repeat(120))),48);
  assert.ok(Buffer.byteLength(clipSearchTerm('é'.repeat(100)))<=48);
  const r=await request('trainings?q='+encodeURIComponent('a'.repeat(120)),undefined,undefined,{cookie:admin});
  assert.equal(r.status,200);
});

await test('archived trainings cannot be opened or receive public submissions',async()=>{
  await request('reauth','POST',{password},{cookie:admin});
  const form=(await request('forms/'+fid,undefined,undefined,{cookie:admin})).data.form;
  const arch=await request('trainings/archive','POST',{ids:[tid],archived:true},{cookie:admin});
  assert.equal(arch.status,200,JSON.stringify(arch.data));
  assert.equal(arch.data.updated,1);
  const auth={Authorization:'Bearer '+form.share_code};
  assert.equal((await request('public/'+fid,undefined,undefined,{headers:auth})).status,404);
  assert.equal((await request('public/'+fid+'/responses','POST',{}, {headers:auth})).status,404);
  assert.equal((await request('trainings/archive','POST',{ids:[tid],archived:false},{cookie:admin})).status,200);
});

await test('bulk archive handles more than the D1 parameter limit',async()=>{
  await request('reauth','POST',{password},{cookie:admin});
  const me=(await request('session',undefined,undefined,{cookie:admin})).data.user.id;
  const ins=db.prepare('INSERT INTO trainings (id,name,program,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?)');
  const ids=[],time=new Date().toISOString();
  for(let i=0;i<101;i++){const id2=crypto.randomUUID();ids.push(id2);ins.run(id2,'Batch '+i,'IHT',me,time,time);}
  const r=await request('trainings/archive','POST',{ids,archived:true},{cookie:admin});
  assert.equal(r.status,200,JSON.stringify(r.data));
  assert.equal(r.data.updated,101);
  const count=db.prepare('SELECT COUNT(*) AS n FROM trainings WHERE id IN ('+ids.map(()=>'?').join(',')+') AND archived=1').get(...ids);
  assert.equal(count.n,101);
});

await test('pimpinan may request summaries and the endpoint is rate-limited',async()=>{
  await request('reauth','POST',{password},{cookie:admin});
  const created=await request('members','POST',{username:'pimpinan1',name:'Pimpinan',password:'analyst-temp-0001',role:'pimpinan'},{cookie:admin});
  assert.equal(created.status,201,JSON.stringify(created.data));
  assert.equal((await request('trainings/'+tid+'/members','PUT',{member_ids:[created.data.id]},{cookie:admin})).status,200);
  let ca=await loginStaff('pimpinan1','analyst-temp-0001');
  ca=cookieOf(await request('account','POST',{current_password:'analyst-temp-0001',password:'analyst-final-0001'},{cookie:ca}));
  let last;
  for(let i=0;i<6;i++)last=await request('trainings/'+tid+'/summary','POST',{force:true},{cookie:ca});
  assert.notEqual(last.status,403);
  assert.equal(last.status,429);
});

await test('templates can only be edited by their creator or an admin',async()=>{
  const c1=await loginStaff('staff1','a-brand-new-secret-1');
  const c2=await loginStaff('staff2','second-new-secret-2');
  const made=await request('templates','POST',{title:'Template PUT',type:'evaluasi',questions:[q('put','short_text','Nama')]},{cookie:c1});
  assert.equal(made.status,201,JSON.stringify(made.data));
  const body={title:'Template PUT v2',type:'evaluasi',description:'',questions:[q('put','short_text','Nama')]};
  assert.equal((await request('templates/'+made.data.id,'PUT',body,{cookie:c2})).status,403);
  assert.equal((await request('templates/'+made.data.id,'PUT',body,{cookie:c1})).status,200);
  assert.equal((await request('templates/'+made.data.id,'PUT',{...body,title:'Diedit admin'},{cookie:admin})).status,200);
  assert.equal((await request('templates/'+made.data.id,'DELETE',undefined,{cookie:admin})).status,200);
});

await test('reading responses does not require recent confirmation',async()=>{
  await request('reauth','POST',{password},{cookie:admin});
  const me=(await request('session',undefined,undefined,{cookie:admin})).data.user.id;
  db.prepare('UPDATE sessions SET reauth_at=? WHERE member_id=?').run(Date.now()-10*60000,me);
  const ok=await request('forms/'+fid+'/responses',undefined,undefined,{cookie:admin});
  assert.equal(ok.status,200);
  assert.ok(ok.data.responses.length>=1);
});

await test('Gemini keys travel in a header and provider errors stay server-side',async()=>{
  const original=globalThis.fetch,calls=[];
  globalThis.fetch=async(url,init)=>{calls.push({url:String(url),headers:init?.headers});return new Response(JSON.stringify({error:{message:'rahasia-provider-jangan-bocor'}}),{status:400,headers:{'Content-Type':'application/json'}});};
  try{
    const svc=mk({GEMINI_API_KEY:'g-key',GROQ_API_KEY:'q-key'});
    const r=await call(svc,'trainings/'+tid+'/summary','POST',{force:true},{cookie:admin});
    assert.equal(r.status,503);
    assert.doesNotMatch(String(r.data.error),/rahasia-provider|Gemini error|Groq error/);
    assert.match(String(r.data.error),/Kode: [a-f0-9]{8}/);
    const gemini=calls.find(c=>c.url.includes('generativelanguage'));
    assert.ok(gemini,'Gemini was called');
    assert.doesNotMatch(gemini.url,/[?&]key=/);
    assert.equal(gemini.headers['x-goog-api-key'],'g-key');
    assert.ok(calls.some(c=>c.url.includes('groq')),'Groq fallback was called');
  }finally{globalThis.fetch=original;}
});

await test('PII is redacted before prompts leave the server',async()=>{
  assert.equal(redactPii('Email budi@example.com, HP 0812-3456-7890, situs https://example.com/profil, NIK 1234567890123456'),'Email [email], HP [telepon], situs [tautan], NIK [nik]');
  assert.equal(redactPii('Pelatihan tanggal 2025-12-09 pukul 09.00'),'Pelatihan tanggal 2025-12-09 pukul 09.00');
  await request('reauth','POST',{password},{cookie:admin});
  const tr=await request('trainings','POST',{name:'Redaksi PII',program:'IHT',status:'Selesai',details:{}},{cookie:admin});
  const ptid=tr.data.id;
  const fr=await request('trainings/'+ptid+'/forms','POST',{title:'Umpan balik',type:'evaluasi'},{cookie:admin});
  const pfid=fr.data.id;
  let form=(await request('forms/'+pfid,undefined,undefined,{cookie:admin})).data.form;
  await request('forms/'+pfid,'PUT',{...form,questions:[q('feedback','long_text','Masukan peserta'),q('name','short_text','Nama peserta')]},{cookie:admin});
  form=(await request('forms/'+pfid,undefined,undefined,{cookie:admin})).data.form;
  assert.equal((await request('forms/'+pfid+'/status','POST',{status:'published'},{cookie:admin})).status,200);
  const raw='Hubungi budi@example.com atau 0812-3456-7890 lewat https://example.com/profil';
  const submitted=await request('public/'+pfid+'/responses','POST',{revision:form.revision,request_id:crypto.randomUUID(),consent:true,answers:{feedback:raw,name:'Budi Santoso'}},{cookie:'',headers:{Authorization:'Bearer '+form.share_code}});
  assert.equal(submitted.status,201,JSON.stringify(submitted.data));
  const original=globalThis.fetch,prompts=[];
  globalThis.fetch=async(url,init)=>{if(String(url).includes('generativelanguage')){prompts.push(JSON.parse(init.body).contents[0].parts[0].text);return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({executive_summary:['Ringkasan'],key_findings:['Temuan'],text_questions:[],recommendations:['Tindakan'],method_notes:['Catatan']})}]}}]}),{status:200,headers:{'Content-Type':'application/json'}});}throw new Error('unexpected provider');};
  try{
    const r=await call(mk({GEMINI_API_KEY:'g-key'}),'trainings/'+ptid+'/summary','POST',{force:true},{cookie:admin});
    assert.equal(r.status,200,JSON.stringify(r.data));
  }finally{globalThis.fetch=original;}
  assert.equal(prompts.length,1);
  assert.match(prompts[0],/\[email\]/);
  assert.match(prompts[0],/\[telepon\]/);
  assert.match(prompts[0],/\[tautan\]/);
  assert.doesNotMatch(prompts[0],/budi@example\.com/);
  assert.doesNotMatch(prompts[0],/0812-3456-7890/);
  assert.doesNotMatch(prompts[0],/Budi Santoso/,'answers to identity questions are not sent to AI providers');
  assert.equal([...storage.keys()].filter(k=>k.startsWith('summaries/'+ptid+'/')).length,1);
  await request('reauth','POST',{password},{cookie:admin});
  assert.equal((await request('trainings/'+ptid,'DELETE',undefined,{cookie:admin})).status,200);
  assert.equal([...storage.keys()].filter(k=>k.startsWith('summaries/'+ptid+'/')).length,0,'summary cache is purged with the training');
});

await test('reports aggregate more than 5.000 responses without loading them all at once',async()=>{
  await request('reauth','POST',{password},{cookie:admin});
  const tr=await request('trainings','POST',{name:'Laporan Besar',program:'IHT',status:'Selesai',details:{}},{cookie:admin});
  const btid=tr.data.id;
  const fr=await request('trainings/'+btid+'/forms','POST',{title:'Survei besar',type:'evaluasi'},{cookie:admin});
  const bfid=fr.data.id;
  let form=(await request('forms/'+bfid,undefined,undefined,{cookie:admin})).data.form;
  await request('forms/'+bfid,'PUT',{...form,questions:[q('feedback','long_text','Masukan')]},{cookie:admin});
  form=(await request('forms/'+bfid,undefined,undefined,{cookie:admin})).data.form;
  assert.equal((await request('forms/'+bfid+'/status','POST',{status:'published'},{cookie:admin})).status,200);
  const time=new Date().toISOString(),future='2999-01-01T00:00:00.000Z';
  const ins=db.prepare('INSERT INTO responses (id,form_id,participant_key,pairing_basis,answers_cipher,score,max_score,request_id,receipt,consent_at,privacy_snapshot,expires_at,submitted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const total=5001;
  for(let start=0;start<total;start+=250){
    const part=await Promise.all(Array.from({length:Math.min(250,total-start)},async(_,offset)=>{const number=start+offset;const rid=crypto.randomUUID();return {rid,key:'P'+String(number).padStart(5,'0'),cipher:await encrypt(DATA_KEY,{feedback:'Jawaban '+number},'answers:'+rid)};}));
    for(const item of part)ins.run(item.rid,bfid,item.key,'none',item.cipher,null,null,crypto.randomUUID(),'receipt-'+item.key,time,'{}',future,time);
  }
  const r=await request('trainings/'+btid+'/report',undefined,undefined,{cookie:admin});
  assert.equal(r.status,200,JSON.stringify(r.data));
  const result=r.data.forms.find(f=>f.id===bfid);
  assert.equal(result.n,total);
  assert.equal(result.questions.find(x=>x.id==='feedback').answered,total);
});

await test('scheduled maintenance purges expired data and derived summary caches',async()=>{
  await request('reauth','POST',{password},{cookie:admin});
  const tr=await request('trainings','POST',{name:'Pemeliharaan',program:'IHT',status:'Selesai',details:{}},{cookie:admin});
  const mtid=tr.data.id;
  const fr=await request('trainings/'+mtid+'/forms','POST',{title:'Form pemeliharaan',type:'evaluasi'},{cookie:admin});
  const mfid=fr.data.id;
  const time=new Date().toISOString(),rid=crypto.randomUUID();
  db.prepare('INSERT INTO responses (id,form_id,participant_key,pairing_basis,answers_cipher,score,max_score,request_id,receipt,consent_at,privacy_snapshot,expires_at,submitted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(rid,mfid,'P-EXPIRED','none','v1.x.y',null,null,crypto.randomUUID(),'receipt-expired',time,'{}','2020-01-01T00:00:00.000Z',time);
  const cacheKey='summaries/'+mtid+'/stale.json',orphan='summaries/'+crypto.randomUUID()+'/orphan.json';
  storage.set(cacheKey,{bytes:'{}',meta:{}});storage.set(orphan,{bytes:'{}',meta:{}});
  const result=await mk({}).maintenance();
  assert.ok(result.responses>=1,JSON.stringify(result));
  assert.equal(storage.has(cacheKey),false,'summary cache for a training with expired responses is removed');
  assert.equal(storage.has(orphan),false,'summary cache for a deleted training is removed');
  assert.ok(result.summary_caches>=2,JSON.stringify(result));
  const audit=db.prepare("SELECT actor_name FROM audit WHERE action='privacy.purge' ORDER BY created_at DESC LIMIT 1").get();
  assert.equal(audit.actor_name,'Sistem');
  await request('reauth','POST',{password},{cookie:admin});
  const manual=await request('settings/purge','POST',{}, {cookie:admin});
  assert.equal(manual.status,200,JSON.stringify(manual.data));
  assert.equal(typeof manual.data.deleted,'number');
});

await test('automatic retention purge is wired to a cron trigger',async()=>{
  const worker=readFileSync('worker/index.ts','utf8');
  assert.match(worker,/async scheduled\(/);
  assert.match(worker,/maintenance\(\)/);
  const vite=readFileSync('vite.config.ts','utf8');
  assert.match(vite,/crons:\s*\["0 18 \* \* \*"\]/);
});

await test('health endpoint answers without exposing configuration',async()=>{
  const r=await request('health',undefined,undefined,{cookie:''});
  assert.equal(r.status,200);
  assert.deepEqual(Object.keys(r.data).sort(),['ok','service','time']);
  assert.equal(r.data.ok,true);
});

await test('public request and feedback forms reach the staff inbox only',async()=>{
  const staffPass='inbox-staff-secret-771', leadPass='inbox-lead-secret-992';
  assert.equal((await request('members','POST',{username:'inbox-staff',name:'Staf Inbox',password:staffPass,role:'staf_hrp'},{cookie:admin})).status,201);
  assert.equal((await request('members','POST',{username:'inbox-lead',name:'Pimpinan Inbox',password:leadPass,role:'pimpinan'},{cookie:admin})).status,201);
  let staffCookie=cookieOf(await request('login','POST',{username:'inbox-staff',password:staffPass}));
  let leadCookie=cookieOf(await request('login','POST',{username:'inbox-lead',password:leadPass}));
  const staffChanged=await request('account','POST',{current_password:staffPass,password:'inbox-staff-final-771'},{cookie:staffCookie});
  assert.equal(staffChanged.status,200);
  staffCookie=cookieOf(staffChanged);
  const leadChanged=await request('account','POST',{current_password:leadPass,password:'inbox-lead-final-992'},{cookie:leadCookie});
  assert.equal(leadChanged.status,200);
  leadCookie=cookieOf(leadChanged);

  const requestPayload={name:'Budi',unit:'SDM',position:'Kepala Unit',contact:'budi@example.com',topic:'Pelatihan Layanan Publik',participant_count:25,preferred_date:'2027-01-20',reason:'Kami membutuhkan pelatihan untuk meningkatkan kualitas layanan.'};
  assert.equal((await request('public/request','POST',{...requestPayload,hp:'bot'})).status,400);
  assert.equal((await request('public/request','POST',{...requestPayload,name:'X'})).status,400);
  const created=await request('public/request','POST',requestPayload);
  assert.equal(created.status,201,JSON.stringify(created.data));
  assert.equal((await request('public/feedback','POST',{message:'Pelatihan sudah bagus, mohon tambah sesi praktik.'})).status,201);
  assert.equal((await request('public/feedback','POST',{message:'bot',hp:'terisi'})).status,400);

  assert.equal((await request('inbox')).status,401);
  assert.equal((await request('inbox',undefined,undefined,{cookie:leadCookie})).status,403);
  const inbox=await request('inbox',undefined,undefined,{cookie:staffCookie});
  assert.equal(inbox.status,200,JSON.stringify(inbox.data));
  const item=inbox.data.requests.find(r=>r.topic===requestPayload.topic);
  assert.ok(item,'request appears in inbox');
  assert.equal(item.status,'new');
  assert.equal(inbox.data.feedback.length,1);

  assert.equal((await request('inbox/request/'+item.id,'PUT',{status:'handled'},{cookie:staffCookie})).status,200);
  const handled=(await request('inbox',undefined,undefined,{cookie:staffCookie})).data.requests.find(r=>r.id===item.id);
  assert.equal(handled.status,'handled');
  assert.equal(handled.handled_by_name,'Staf Inbox');
  assert.equal((await request('inbox/request/'+item.id,'DELETE',undefined,{cookie:leadCookie})).status,403);
  assert.equal((await request('inbox/request/'+item.id,'DELETE',undefined,{cookie:staffCookie})).status,200);
  assert.equal((await request('inbox',undefined,undefined,{cookie:staffCookie})).data.requests.some(r=>r.id===item.id),false);

  const feedback=(await request('inbox',undefined,undefined,{cookie:staffCookie})).data.feedback[0];
  assert.equal((await request('inbox/feedback/'+feedback.id,'PUT',{status:'handled'},{cookie:staffCookie})).status,200);
  assert.equal((await request('inbox/feedback/'+feedback.id,'PUT',{status:'unknown'},{cookie:staffCookie})).status,400);
});
