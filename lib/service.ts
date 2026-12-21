/* eslint-disable @typescript-eslint/no-explicit-any -- D1 rows and Cloudflare bindings are intentionally untyped in this data layer. */
import { z } from 'zod';
import { PROGRAMS, STATUSES, FORM_TYPES, TRAINING_EXPORT_COLUMNS, trainingExportRecord, cleanQuestions, publicQuestions, validateAnswers, computeScore, normalize, csv, csvCell, mean, ROLES, type Question, type Training } from './domain';
import { encrypt, decrypt, sha256, keyedHash, randomToken, readJson, requireMutationOrigin, secureResponse, HttpError, fail } from './security';
import { hashPassword, verifyPassword } from './password';
import { blogPostInput, blogStatusInput, formatBlogPost, RESERVED_BLOG_SLUGS, slugify, uniqueBlogSlug, type BlogFormatResult } from './blog';
import { publicRequestSchema, requestAssignSchema, requestRejectSchema, requestStatusUpdateSchema, canTransitionRequest, REQUEST_STATUS_LABELS, REQUEST_SERVICE_TYPES, type RequestStatus } from './request-fields';
export type AppEnv = {
    DB: any;
    BUCKET: any;
    DATA_KEY: string;
    APP_ORIGIN: string;
    SETUP_MODE?: string;
    SETUP_CODE?: string;
    TELEGRAM_TOKEN?: string;
    TELEGRAM_CHAT_ID?: string;
    GEMINI_API_KEY?: string;
    GROQ_API_KEY?: string;
    GEMINI_MODEL?: string;
    GROQ_MODEL?: string;
};
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const credentials = z.object({ username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/, 'Username 3–40 karakter: huruf kecil, angka, titik, garis bawah, hubung.'), password: z.string().min(1).max(128) });
const WEAK_PASSWORDS = new Set(['password', 'password1', 'password123', 'password1234', 'passw0rd', '12345678', '123456789', '1234567890', '12345678901', '12341234', '12344321', '11111111', '00000000', 'qwerty123', 'qwertyuiop', 'asdfghjk', 'admin123', 'admin1234', 'root1234', 'test1234', 'letmein', 'welcome', 'welcome1', 'iloveyou', 'iloveyou123', 'abc12345', 'monkey123', 'dragon123', 'master123', 'sunshine123', 'princess123', 'football123']);
const strongPassword = z.string().min(12, 'Sandi minimal 12 karakter.').max(128, 'Sandi maksimal 128 karakter.').refine(p => !WEAK_PASSWORDS.has(p.trim().toLowerCase()), 'Sandi terlalu umum dan mudah ditebak.');
const assertPassword = (password: unknown, username?: string, current?: string) => { const p = String(password ?? ''), normalized = p.trim().toLowerCase(); if (current !== undefined && p === current)
        fail(400, 'Sandi baru tidak boleh sama dengan sandi saat ini.'); if (username && (normalized === username.toLowerCase() || normalized.endsWith('123') && normalized === username.toLowerCase() + '123'))
        fail(400, 'Sandi tidak boleh sama dengan username.'); return strongPassword.parse(password); };
const trainingInput = z.object({ name: z.string().trim().min(1).max(200), program: z.enum(PROGRAMS), status: z.enum(STATUSES), start_date: z.string().max(10).default(''), end_date: z.string().max(10).default(''), location: z.string().max(300).default(''), facilitator: z.string().max(200).default(''), details: z.record(z.string(), z.union([z.string().max(4000), z.number().finite()])).default({}), version: z.number().int().optional() });
const publicRequestInput = z.object({ name: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(120, 'Nama maksimal 120 karakter.'), unit: z.string().trim().max(150).default(''), position: z.string().trim().max(150).default(''), contact: z.string().trim().min(5, 'Isi email atau nomor WhatsApp yang dapat dihubungi.').max(200), topic: z.string().trim().min(3, 'Tulis topik kegiatan minimal 3 karakter.').max(200), participant_count: z.number().int().min(1, 'Jumlah peserta minimal 1.').max(100000).nullable().optional(), preferred_date: z.string().trim().max(10).default('').refine(v => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Tanggal usulan tidak valid.'), reason: z.string().trim().min(10, 'Jelaskan kebutuhan minimal 10 karakter.').max(3000, 'Kebutuhan maksimal 3.000 karakter.'), hp: z.string().max(200).optional().default('') });
const publicFeedbackInput = z.object({ name: z.string().trim().max(120).default(''), contact: z.string().trim().max(200).default(''), training: z.string().trim().max(200).default(''), message: z.string().trim().min(10, 'Tulis masukan minimal 10 karakter.').max(3000, 'Masukan maksimal 3.000 karakter.'), hp: z.string().max(200).optional().default('') });
const json = (data: unknown, status = 200) => Response.json(data, { status });
const isHttpUrl = (v: unknown) => { if (typeof v !== 'string' || !v)
    return false; try {
    return ['https:', 'http:'].includes(new URL(v).protocol);
}
catch {
    return false;
} };
const safeUrl = (v: unknown) => isHttpUrl(v) ? String(v) : '';
export const clipSearchTerm = (value: string, maxBytes = 48) => { let out = ''; let bytes = 0; for (const char of value) { const size = new TextEncoder().encode(char).length; if (bytes + size > maxBytes) break; out += char; bytes += size; } return out; };
export const redactPii = (value: unknown) => String(value ?? '')
    .replace(/https?:\/\/\S+/gi, (url) => '[tautan]' + (url.match(/[.,;:!?]+$/)?.[0] ?? ''))
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b(?:\+62|62|0)8[1-9][0-9]{6,11}\b/g, '[telepon]')
    .replace(/\b\d{16}\b/g, '[nik]')
    .replace(/\b\+?\d(?:[\s().-]*\d){8,}\b/g, '[telepon]')
    .replace(/\s+/g, ' ')
    .trim();
export function structuredLog(level: 'info' | 'warn' | 'error', event: string, fields: Record<string, unknown> = {}) {
    let line: string;
    try {
        line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields }, (_key, value) => typeof value === 'string' ? value.slice(0, 500) : value);
    }
    catch {
        line = JSON.stringify({ ts: new Date().toISOString(), level, event });
    }
    if (level === 'error')
        console.error(line);
    else if (level === 'warn')
        console.warn(line);
    else
        console.log(line);
}
export const REPORT_MAX_RESPONSES = 50000;
const AGGREGATE_CHUNK = 400;
const SUMMARY_SAMPLE_LIMIT = 60;
const cleanOther = (v: any) => typeof v === 'string' && v.startsWith('__other__:') ? 'Lainnya: ' + v.slice(10) : v;
const safeMember = (m: any) => ({ id: m.id, name: m.name, username: m.username, role: m.role, active: m.active, must_change_password: m.must_change_password, totp_enabled: !!m.totp_cipher });
export function createService(env: AppEnv) {
    const db = env.DB;
    const stmt = (sql: string, ...args: unknown[]) => db.prepare(sql).bind(...args);
    const one = async (sql: string, ...args: unknown[]) => stmt(sql, ...args).first();
    const nextTrackingCode = async (table: 'activity_requests' | 'public_feedback' | 'requests', prefix: 'HRP' | 'MAS') => {
        const year = new Date().getFullYear();
        const row = await one(`SELECT COUNT(*) + 1 AS next_number FROM ${table} WHERE created_at >= ?`, `${year}-01-01T00:00:00.000Z`);
        const number = Math.max(1, Number(row?.next_number ?? 1));
        const candidate = `${prefix}-${year}-${String(number).padStart(4, '0')}`;
        const taken = await one(`SELECT 1 FROM ${table} WHERE tracking_code=?`, candidate);
        return taken ? `${prefix}-${year}-${randomToken().slice(0, 8).toUpperCase()}` : candidate;
    };
    const all = async (sql: string, ...args: unknown[]) => (await stmt(sql, ...args).all()).results;
    const run = async (sql: string, ...args: unknown[]) => stmt(sql, ...args).run();
    const auditStmt = (user: any, action: string, target: string | null = null, detail = '') => stmt('INSERT INTO audit (id,actor_id,actor_name,action,target_id,detail,created_at) VALUES (?,?,?,?,?,?,?)', id(), user?.id ?? null, user?.name ?? (user ? 'Peserta' : 'Sistem'), action, target, detail, now());
    const log = async (user: any, action: string, target: string | null = null, detail = '') => auditStmt(user, action, target, detail).run();
    const redactSecrets = (value: unknown) => { let text = String(value ?? ''); for (const secret of [env.GEMINI_API_KEY, env.GROQ_API_KEY, env.TELEGRAM_TOKEN]) if (secret) text = text.split(secret).join('[redacted]'); return text.slice(0, 300); };
    const structured = (level: 'info' | 'warn' | 'error', event: string, fields: Record<string, unknown> = {}) => { const safe: Record<string, unknown> = {}; for (const [key, value] of Object.entries(fields)) safe[key] = typeof value === 'string' ? redactSecrets(value) : value; structuredLog(level, event, safe); };
    const blogTagRows = async (postIds: string[]): Promise<Record<string, unknown>[]> => postIds.length
        ? await all(`SELECT pt.post_id,t.name,t.slug FROM blog_post_tags pt JOIN blog_tags t ON t.id=pt.tag_id WHERE pt.post_id IN (${postIds.map(() => '?').join(',')})`, ...postIds)
        : [];
    const blogPostById = async (postId: string, publishedOnly = false): Promise<BlogFormatResult | null> => {
        const row = await one(`SELECT p.*,c.name AS category_name,c.slug AS category_slug FROM blog_posts p LEFT JOIN blog_categories c ON c.id=p.category_id WHERE p.id=? AND p.deleted_at IS NULL${publishedOnly ? ` AND p.status='published' AND p.published_at IS NOT NULL` : ''}`, postId);
        if (!row) return null;
        return formatBlogPost(row as Record<string, unknown>, await blogTagRows([postId]));
    };
    const upsertBlogTerm = async (table: 'blog_categories' | 'blog_tags', name: string) => {
        const clean = String(name ?? '').trim().slice(0, 100);
        if (!clean) return null;
        const termSlug = slugify(clean);
        await run(`INSERT INTO ${table} (id,name,slug,created_at) VALUES (?,?,?,?) ON CONFLICT(slug) DO UPDATE SET name=excluded.name`, id(), clean, termSlug, now());
        return await one(`SELECT id,name,slug FROM ${table} WHERE slug=?`, termSlug);
    };
    const blogCover = async (mediaId?: string | null) => {
        if (!mediaId) return { key: null, mime: null };
        const row = await one('SELECT key,mime FROM blog_media WHERE id=?', mediaId);
        if (!row)
            fail(400, 'Sampul tidak ditemukan. Unggah ulang gambar.');
        return { key: String(row.key), mime: String(row.mime) };
    };
    const blogPublicMedia = async (mediaId: string) => {
        const row = await one(`SELECT m.* FROM blog_media m JOIN blog_posts p ON p.id=m.post_id WHERE m.id=? AND p.status='published' AND p.deleted_at IS NULL`, mediaId);
        if (!row)
            fail(404, 'Gambar tidak ditemukan.');
        const file = await env.BUCKET.get(String(row.key));
        if (!file)
            fail(404, 'Gambar tidak tersedia.');
        return new Response(file.body, { headers: { 'Content-Type': String(row.mime), 'Content-Length': String(row.size), 'Content-Security-Policy': "default-src 'none'; sandbox" } });
    };
    const purgeSummaryCache = async (trainingId: string, keepKey?: string) => { let deleted = 0; try {
        let cursor: string | undefined;
        do {
            const page: any = await env.BUCKET.list({ prefix: 'summaries/' + trainingId + '/', ...(cursor ? { cursor } : {}) });
            const keys: string[] = (page?.objects ?? []).map((object: any) => String(object?.key ?? '')).filter((key: string) => key && key !== keepKey);
            for (const key of keys) {
                await env.BUCKET.delete(key).catch(() => { });
                deleted++;
            }
            cursor = page?.truncated ? page?.cursor : undefined;
        } while (cursor);
    }
    catch (error) {
        structured('warn', 'summary.cache_purge_failed', { training_id: trainingId, error: error instanceof Error ? error.message : String(error) });
    } return deleted; };
    const purgeOrphanSummaries = async () => { let deleted = 0; try {
        let cursor: string | undefined;
        do {
            const page: any = await env.BUCKET.list({ prefix: 'summaries/', ...(cursor ? { cursor } : {}) });
            const objects: any[] = page?.objects ?? [];
            const trainingIds: string[] = [...new Set(objects.map((object: any) => String(object?.key ?? '').split('/')[1]).filter(Boolean))];
            const known = new Set<string>();
            for (const trainingId of trainingIds)
                if (await one('SELECT 1 FROM trainings WHERE id=?', trainingId))
                    known.add(trainingId);
            for (const object of objects) {
                const key = String(object?.key ?? '');
                const trainingId = key.split('/')[1];
                if (key && (!trainingId || !known.has(trainingId))) {
                    await env.BUCKET.delete(key).catch(() => { });
                    deleted++;
                }
            }
            cursor = page?.truncated ? page?.cursor : undefined;
        } while (cursor);
    }
    catch (error) {
        structured('warn', 'summary.orphan_purge_failed', { error: error instanceof Error ? error.message : String(error) });
    } return deleted; };
    async function maintenance(actor: any = null) {
        const expired = await all('SELECT DISTINCT f.training_id AS training_id FROM responses r JOIN forms f ON f.id=r.form_id WHERE r.expires_at<=?', now());
        const responses = await run('DELETE FROM responses WHERE expires_at<=?', now());
        const sessions = await run('DELETE FROM sessions WHERE expires_at<=?', Date.now());
        const rateLimits = await run('DELETE FROM rate_limits WHERE expires_at<=?', Math.floor(Date.now() / 1000));
        let summaryCaches = 0;
        for (const row of expired)
            summaryCaches += await purgeSummaryCache(row.training_id);
        summaryCaches += await purgeOrphanSummaries();
        const result = { responses: Number(responses.meta.changes ?? 0), sessions: Number(sessions.meta.changes ?? 0), rate_limits: Number(rateLimits.meta.changes ?? 0), summary_caches: summaryCaches };
        await log(actor, 'privacy.purge', 'hrportal', `${result.responses} respons, ${result.sessions} sesi, ${result.rate_limits} pembatas, ${result.summary_caches} cache ringkasan`);
        return result;
    }
    const notifyTelegram = async (category: string, author: string, text: string) => { try { const token = env.TELEGRAM_TOKEN, chatId = env.TELEGRAM_CHAT_ID; if (!token || !chatId)
        return; const label = category === 'bug' ? 'Laporan error/bug 🐛' : 'Saran pengembangan 💡'; try { const res = await fetch('https://api.telegram.org/bot' + token + '/sendMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chatId, text: '🔔 ' + label + '\n\nDari: ' + author + '\n\n' + text.slice(0, 500) }) }); if (!res.ok) console.error('HRP Insight Telegram status', res.status, await res.text().catch(() => '')); }
    catch (e) { console.error('HRP Insight Telegram kirim gagal:', e instanceof Error ? e.message : String(e)); } }
    catch { } };
    async function rate(key: string, limit: number, seconds = 600) { const time = Math.floor(Date.now() / 1000); const bucket = Math.floor(time / seconds); const k = await keyedHash(env.DATA_KEY, 'rate:' + key + ':' + bucket); const row = await one('INSERT INTO rate_limits (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count', k, time + seconds); if (row.count > limit)
        fail(429, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.'); }
    async function rateCheck(key: string, limit: number, seconds = 600) { const time = Math.floor(Date.now() / 1000); const bucket = Math.floor(time / seconds); const k = await keyedHash(env.DATA_KEY, 'rate:' + key + ':' + bucket); const row = await one('SELECT count FROM rate_limits WHERE key=?', k); if ((row?.count ?? 0) >= limit)
        fail(429, 'Terlalu banyak percobaan. Tunggu beberapa menit.'); }
    async function rateBump(key: string, seconds = 600) { const time = Math.floor(Date.now() / 1000); const bucket = Math.floor(time / seconds); const k = await keyedHash(env.DATA_KEY, 'rate:' + key + ':' + bucket); await one('INSERT INTO rate_limits (key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count', k, time + seconds); }
    async function housekeeping() { try {
        await run('DELETE FROM rate_limits WHERE expires_at<=?', Math.floor(Date.now() / 1000));
        await run('DELETE FROM sessions WHERE expires_at<=?', Date.now());
    }
    catch { } }
    async function getSession(request: Request) { const token = request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-hrportal_session=([a-f0-9]{64})(?:;|$)/)?.[1]; if (!token)
        return null; const hash = await sha256(token); const t = Date.now(); const session = await one('SELECT s.hash,s.reauth_at,s.expires_at,s.last_seen,m.* FROM sessions s JOIN members m ON m.id=s.member_id WHERE s.hash=? AND s.expires_at>? AND s.last_seen>? AND m.active=1', hash, t, t - 60 * 60 * 1000); if (!session)
        return null; if (session.last_seen < t - 60000)
        await run('UPDATE sessions SET last_seen=? WHERE hash=?', t, hash); return session; }
    async function requireUser(request: Request) { const u = await getSession(request); if (!u)
        fail(401, 'Masuk untuk melanjutkan.'); return u; }
    const requireAdmin = (u: any) => { if (u.role !== 'admin')
        fail(403, 'Hanya admin yang dapat melakukan ini.'); };
    const requireEditor = (u: any) => { if (!['admin', 'staf_hrp'].includes(u.role))
        fail(403, 'Hanya Staf HRP dan admin yang dapat mengubah data ini.'); if (u.must_change_password)
        fail(403, 'Ganti sandi sementara.'); };
    const requireReviewer = (u: any) => { if (!['admin', 'pimpinan'].includes(u.role))
        fail(403, 'Hanya Pimpinan dan admin yang dapat meninjau atau menyetujui.'); if (u.must_change_password)
        fail(403, 'Ganti sandi sementara.'); };
    const requireDataAccess = (u: any) => { if (!['admin', 'staf_hrp', 'pimpinan'].includes(u.role))
        fail(403, 'Akun ini tidak memiliki akses ke data respons.'); if (u.must_change_password)
        fail(403, 'Ganti sandi sementara.'); };
    const requireRecent = (u: any) => { if (u.reauth_at < Date.now() - 5 * 60000)
        fail(428, 'Konfirmasikan sandi untuk melanjutkan.'); };
    async function trainingAccess(u: any, trainingId: string) { const t = await one('SELECT * FROM trainings WHERE id=?', trainingId); if (!t)
        fail(404, 'Kegiatan tidak ditemukan.'); if (u.role !== 'admin' && u.role !== 'pimpinan' && t.created_by !== u.id && !await one('SELECT 1 FROM training_members WHERE training_id=? AND member_id=?', trainingId, u.id))
        fail(404, 'Kegiatan tidak ditemukan.'); return t; }
    async function formAccess(u: any, formId: string) { const f = await one('SELECT * FROM forms WHERE id=?', formId); if (!f)
        fail(404, 'Formulir tidak ditemukan.'); await trainingAccess(u, f.training_id); return f; }
    async function formData(f: any, withShare = false) { const { questions_json, share_hash, share_cipher, ...rest } = f; return { ...rest, questions: JSON.parse(questions_json), ...(withShare ? { share_code: await decrypt(env.DATA_KEY, share_cipher, 'share:' + f.id) } : {}) }; }
    async function newForm(u: any, trainingId: string, b: any, source?: any) { await trainingAccess(u, trainingId); const title = z.string().trim().min(1).max(200).parse(b.title); const type = z.enum(FORM_TYPES.map(x => x[0]) as [
        string,
        ...string[]
    ]).parse(b.type); const questions = cleanQuestions(source?.questions ?? b.questions ?? []); const fid = id(), token = randomToken(), time = now(); await db.batch([stmt('INSERT INTO forms (id,training_id,title,type,description,questions_json,share_hash,share_cipher,pair_question_id,version,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', fid, trainingId, title, type, source?.description ?? '', JSON.stringify(questions), await sha256(token), await encrypt(env.DATA_KEY, token, 'share:' + fid), source?.pair_question_id ?? null, source?.training_id && source?.version ? source.version + 1 : 1, u.id, time, time), auditStmt(u, 'form.create', fid)]); return { id: fid }; }
    async function publicForm(request: Request, formId: string) { const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''; if (!/^[a-f0-9]{64}$/.test(token))
        fail(404, 'Tautan formulir tidak berlaku.'); const f = await one('SELECT f.*,t.name AS training_name,t.banner AS training_banner FROM forms f JOIN trainings t ON t.id=f.training_id WHERE f.id=? AND f.share_hash=? AND t.archived=0', formId, await sha256(token)); if (!f || f.status !== 'published' || (f.expires_at && f.expires_at <= now()))
        fail(404, 'Formulir belum dibuka, ditutup, atau tautan tidak berlaku.'); return f; }
    async function rawResponses(f: any) { const rows = await all('SELECT * FROM responses WHERE form_id=? AND expires_at>? ORDER BY submitted_at DESC LIMIT 5001', f.id, now()); if (rows.length > 5000)
        fail(422, 'Formulir melebihi 5.000 respons. Hubungi admin untuk ekspor database.'); return Promise.all(rows.map(async (r: any) => ({ id: r.id, participant_key: r.participant_key, pairing_basis: r.pairing_basis, score: r.score, max_score: r.max_score, submitted_at: r.submitted_at, excluded: r.excluded, exclusion_reason: r.exclusion_reason, receipt: r.receipt, answers: await decrypt(env.DATA_KEY, r.answers_cipher, 'answers:' + r.id) }))); }
    async function aggregateForm(f: any) {
        const qs: Question[] = JSON.parse(f.questions_json);
        const stats = qs.filter(q => !['section', 'pagebreak'].includes(q.type)).map(q => ({
            q,
            opts: (q.type === 'yes_no' ? ['Ya', 'Tidak'] : q.type === 'likert' ? Array.from({ length: q.scale }, (_, i) => String(i + 1)) : q.options) as string[],
            counts: new Map<string, number>(),
            answered: 0,
            sum: 0,
            other: 0,
            samples: [] as string[],
            sampleTotal: 0
        }));
        const identityQuestion = (label: string) => /(nama lengkap|nama peserta|nama anda|nama responden|e-?mail|surel|alamat|telepon|telp|whatsapp|nik|nim|nip|ktp|kontak)/i.test(label) || /^(nama|hp|wa)(\s*[:\-]|\s*$)/i.test(label.trim());
        const pairs: any[] = [];
        let n = 0, excluded = 0, scoreSum = 0, scoreCount = 0, scanned = 0, cursor = '';
        while (true) {
            const rows = await all('SELECT id,participant_key,pairing_basis,score,max_score,excluded,answers_cipher FROM responses WHERE form_id=? AND expires_at>? AND participant_key>? ORDER BY participant_key LIMIT ?', f.id, now(), cursor, AGGREGATE_CHUNK);
            if (!rows.length)
                break;
            scanned += rows.length;
            if (scanned > REPORT_MAX_RESPONSES)
                fail(422, 'Formulir melebihi 50.000 respons. Gunakan ekspor basis data untuk analisis lanjutan.');
            cursor = rows[rows.length - 1].participant_key;
            const decrypted = await Promise.all(rows.map(async (r: any) => ({ r, answers: await decrypt(env.DATA_KEY, r.answers_cipher, 'answers:' + r.id) })));
            for (const { r, answers } of decrypted) {
                if (r.excluded) {
                    excluded++;
                    continue;
                }
                n++;
                if (r.max_score > 0) {
                    scoreSum += r.score / r.max_score * 100;
                    scoreCount++;
                    if (r.pairing_basis === 'field')
                        pairs.push({ participant_key: r.participant_key, score: r.score, max_score: r.max_score });
                }
                for (const s of stats) {
                    const value: any = answers[s.q.id];
                    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0))
                        continue;
                    s.answered++;
                    if (s.q.type === 'likert' || s.q.type === 'number')
                        s.sum += Number(value);
                    let hasOther = false;
                    for (const item of Array.isArray(value) ? value : [value]) {
                        const text = String(item);
                        if (text.startsWith('__other__:')) {
                            hasOther = true;
                            continue;
                        }
                        if (s.opts.includes(text))
                            s.counts.set(text, (s.counts.get(text) ?? 0) + 1);
                    }
                    if (hasOther)
                        s.other++;
                    if ((s.q.type === 'short_text' || s.q.type === 'long_text') && !identityQuestion(s.q.label)) {
                        const clean = redactPii(cleanTextAnswer(value));
                        if (clean && clean.length > 1) {
                            s.sampleTotal++;
                            if (s.samples.length < SUMMARY_SAMPLE_LIMIT)
                                s.samples.push(clean);
                        }
                    }
                }
            }
        }
        const questions = stats.map(s => {
            const distribution = s.opts.map(option => ({ option, count: s.counts.get(option) ?? 0 }));
            if (s.other)
                distribution.push({ option: 'Lainnya', count: s.other });
            return { id: s.q.id, label: s.q.label, type: s.q.type, answered: s.answered, missing: n - s.answered, mean: ['likert', 'number'].includes(s.q.type) ? (s.answered ? Math.round(s.sum / s.answered * 100) / 100 : null) : null, distribution };
        });
        const samples = new Map<string, { answers: string[]; total: number }>();
        for (const s of stats)
            samples.set(s.q.id, { answers: s.samples, total: s.sampleTotal });
        return { questions, samples, pairs, n, excluded, score_mean: scoreCount ? Math.round(scoreSum / scoreCount * 100) / 100 : null };
    }
    async function computeReport(u: any, trainingId: string, preId?: string | null, postId?: string | null) {
        const t = await trainingAccess(u, trainingId);
        const fs = await all('SELECT * FROM forms WHERE training_id=? ORDER BY created_at', t.id);
        const results: any[] = [];
        for (const f of fs) {
            const agg = await aggregateForm(f);
            results.push({ id: f.id, title: f.title, type: f.type, version: f.version, questions: agg.questions, n: agg.n, excluded: agg.excluded, score_mean: agg.score_mean, pairs: agg.pairs, samples: agg.samples });
        }
        const pre = results.find(f => f.id === preId) ?? results.find(f => f.type === 'pretest');
        const post = results.find(f => f.id === postId) ?? results.find(f => f.type === 'posttest');
        const matches: any[] = [];
        if (pre && post) {
            const a = new Map(pre.pairs.map((r: any) => [r.participant_key, r]));
            for (const r of post.pairs) {
                const p: any = a.get(r.participant_key);
                if (p)
                    matches.push({ pre: p.score / p.max_score * 100, post: r.score / r.max_score * 100 });
            }
        }
        return {
            report: { training: { ...t, banner: !!t.banner, details: JSON.parse(t.details_json) }, forms: results.map(({ pairs, samples, ...f }) => f), pairing: { pre_id: pre?.id ?? null, post_id: post?.id ?? null, n: matches.length, pre_mean: mean(matches.map(x => x.pre)), post_mean: mean(matches.map(x => x.post)), gain: mean(matches.map(x => x.post - x.pre)), unmatched_pre: (pre?.n ?? 0) - matches.length, unmatched_post: (post?.n ?? 0) - matches.length }, generated_at: now() },
            samples: new Map(results.map(f => [f.id, f.samples]))
        };
    }
    async function report(u: any, trainingId: string, preId?: string | null, postId?: string | null) {
        const data = (await computeReport(u, trainingId, preId, postId)).report;
        const qc = await one(`SELECT q.*, rb.name AS reviewer_name, rq.name AS requester_name FROM report_qc q LEFT JOIN members rb ON rb.id=q.reviewed_by LEFT JOIN members rq ON rq.id=q.requested_by WHERE q.training_id=?`, trainingId);
        return { ...data, qc: qc ? { status: qc.status, note: qc.note, requested_by_name: qc.requester_name ?? '', requested_at: qc.requested_at, reviewed_by_name: qc.reviewer_name ?? '', reviewed_at: qc.reviewed_at } : { status: 'not_requested', note: '', requested_by_name: '', requested_at: null, reviewed_by_name: '', reviewed_at: null } };
    }

    function pct(n: number, total: number) { return total ? Math.round(n / total * 1000) / 10 : 0; }
    function cleanTextAnswer(v: any) { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); return s.length > 400 ? s.slice(0, 397) + '...' : s; }
    function safeQuote(s: any) { return redactPii(s).slice(0, 220); }

    async function summaryPayload(u: any, trainingId: string, preId?: string | null, postId?: string | null) {
        const { report: r, samples } = await computeReport(u, trainingId, preId, postId);
        const d = r.training.details ?? {};
        const forms: any[] = [];
        for (const f of r.forms) {
            const formSamples = samples.get(f.id);
            const questions = f.questions.map((q: any) => {
                const base: any = { id: q.id, label: q.label, type: q.type, answered: q.answered, missing: q.missing, mean: q.mean, distribution: (q.distribution || []).map((d2: any) => ({ option: d2.option, count: d2.count, percent: pct(d2.count, q.answered) })) };
                if (q.type === 'short_text' || q.type === 'long_text') {
                    const sample = formSamples?.get(q.id);
                    base.sample_answers = sample?.answers ?? [];
                    base.sample_total = sample?.total ?? 0;
                    base.sample_truncated = (sample?.total ?? 0) > SUMMARY_SAMPLE_LIMIT;
                }
                return base;
            });
            forms.push({ id: f.id, title: f.title, type: f.type, version: f.version, n: f.n, excluded: f.excluded, score_mean: f.score_mean, questions });
        }
        const totalResponses = r.forms.reduce((s, f) => s + f.n, 0);
        const totalExcluded = r.forms.reduce((s, f) => s + (f.excluded || 0), 0);
        return {
            generated_at: r.generated_at,
            training: { name: r.training.name, program: r.training.program, status: r.training.status, start_date: r.training.start_date, end_date: r.training.end_date, location: r.training.location, facilitator: r.training.facilitator, details: { organizer: d.organizer ?? '', category: d.category ?? '', grade_level: d.grade_level ?? '', method: d.method ?? '', participant_count: d.participant_count ?? '', description: d.description ?? '' } },
            metrics: { form_count: r.forms.length, total_responses: totalResponses, total_excluded: totalExcluded },
            pairing: r.pairing,
            forms
        };
    }

    function extractJson(text: string) {
        const t = String(text || '').trim();
        const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
        const raw = fenced ? fenced[1] : t;
        const start = raw.indexOf('{'); const end = raw.lastIndexOf('}');
        if (start === -1 || end === -1) throw new Error('bad_json');
        return JSON.parse(raw.slice(start, end + 1));
    }

    function normalizeSummary(out: any, payload: any) {
        const limit = (s: any, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
        const bullets = (v: any, n: number) => Array.isArray(v) ? v.map((x: any) => limit(x, 280)).filter(Boolean).slice(0, n) : [];
        const tq = Array.isArray(out?.text_questions) ? out.text_questions : [];
        const byId = new Map<string, any>();
        for (const form of payload.forms) for (const q of form.questions) byId.set(q.id, q);
        const text_questions = tq.map((item: any) => {
            const q = byId.get(String(item?.question_id || ''));
            const answered = Number(q?.answered || 0);
            const themes = Array.isArray(item?.themes) ? item.themes.map((th: any) => {
                const count = Math.max(0, Math.min(answered || 9999, Math.round(Number(th?.count || 0))));
                const percent = answered ? pct(count, answered) : Math.max(0, Math.min(100, Number(th?.percent || 0)));
                return { name: limit(th?.name, 80), count, percent, representative_quote: safeQuote(limit(th?.representative_quote, 220)), note: limit(th?.note, 160) };
            }).filter((th: any) => th.name).slice(0, 6) : [];
            return { question_id: String(item?.question_id || ''), question_label: limit(item?.question_label || q?.label || '', 200), answered, themes };
        }).filter((x: any) => x.question_id && byId.has(x.question_id));
        return { executive_summary: bullets(out?.executive_summary, 5), key_findings: bullets(out?.key_findings, 8), recommendations: bullets(out?.recommendations, 8), method_notes: bullets(out?.method_notes, 6), text_questions };
    }

    function summaryPrompt(payload: any) {
        const safe = { ...payload, training: { ...payload.training, name: redactPii(payload.training?.name), location: redactPii(payload.training?.location), facilitator: redactPii(payload.training?.facilitator), details: { ...(payload.training?.details ?? {}), organizer: redactPii(payload.training?.details?.organizer), description: redactPii(payload.training?.details?.description) } } };
        return [
            'Anda adalah analis evaluasi program pelatihan untuk tim Research & Publication (HRP/HAFECS).',
            'Tugas: buat ringkasan laporan analisis kegiatan berdasarkan DATA JSON yang diberikan. Jangan mengarang angka. Gunakan hanya data yang ada.',
            '',
            'ATURAN BAHASA & GAYA:',
            '- Bahasa Indonesia baku, formal, netral, sudut pandang orang ketiga ("peserta").',
            '- Kalimat aktif/pasif netral, tanpa opini subjektif/promosi.',
            '- Angka desimal pakai koma dan satu angka di belakang koma (contoh 57,8%). Persentase boleh disertai jumlah orang bila bisa dihitung dari data.',
            '- Kata penghubung yang dianjurkan: "diikuti", "didominasi", "paling tinggi/paling rendah", "Hal ini menunjukkan bahwa...".',
            '- Jangan mengulang semua data; sebut 2-3 nilai tertinggi/terendah lalu 1 kalimat interpretasi ringan.',
            '',
            'STRUKTUR YANG HARUS DIIKUTI (isi field JSON):',
            '- executive_summary: tepat 5 butir ringkasan eksekutif (temuan kunci) berbasis angka yang ada.',
            '- key_findings: 4-8 butir temuan utama berbasis angka (demografi/kondisi awal/hasil/kebutuhan sesuai data yang tersedia).',
            '- text_questions: untuk SETIAP pertanyaan bertipe short_text/long_text yang punya sample_answers, kelompokkan jawaban menjadi tema kuantitatif.',
            '  Untuk tiap tema: name (nama tema singkat), count (jumlah jawaban yang masuk tema, integer), percent (persentase dari answered, 1 desimal), representative_quote (1 kutipan jawaban paling membantu evaluator: spesifik/ada alasan/bisa ditindaklanjuti; anonim; JANGAN sertakan nama/kontak/identitas), note (1 kalimat interpretasi singkat).',
            '  - Total count seluruh tema pada satu pertanyaan harus <= answered. Jika ada jawaban lain-lain, buat tema "Lainnya".',
            '  - Pilih kutipan yang paling membantu evaluator, bukan jawaban umum seperti "sudah bagus". Kutipan harus diambil/diringkas dekat dari sample_answers.',
            '  - Jika sample_answers kosong, kembalikan themes kosong.',
            '- recommendations: 3-6 butir. RUMUS: "tindakan + (bukti data dalam kurung)".',
            '- method_notes: 2-4 catatan metode/keterbatasan data (mis. n, jawaban ganda bila total distribusi > answered, data kosong/bermasalah dicatat apa adanya).',
            '',
            'Keluarkan HANYA JSON valid dengan bentuk:',
            '{"executive_summary":["..."],"key_findings":["..."],"text_questions":[{"question_id":"...","question_label":"...","themes":[{"name":"...","count":0,"percent":0.0,"representative_quote":"...","note":"..."}]}],"recommendations":["..."],"method_notes":["..."]}',
            '',
            'DATA:',
            JSON.stringify(safe)
        ].join('\n');
    }

    async function callGemini(prompt: string) {
        const key = env.GEMINI_API_KEY;
        if (!key) return { ok: false, reason: 'missing', detail: 'GEMINI_API_KEY belum diatur.' };
        const model = env.GEMINI_MODEL || 'gemini-flash-latest';
        const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
        let res: Response;
        try {
            res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } }) });
        } catch (e) {
            return { ok: false, reason: 'network', detail: 'Gagal menghubungi layanan AI (Gemini).' };
        }
        if (res.status === 429 || res.status === 503) return { ok: false, reason: 'limit', detail: 'Layanan Gemini sedang sibuk (' + res.status + ').' };
        if (!res.ok) {
            const body: any = await res.json().catch(() => null);
            const msg = String(body?.error?.message || '').slice(0, 180);
            return { ok: false, reason: 'error', detail: 'Gemini error ' + res.status + (msg ? ': ' + msg : '.') };
        }
        const data: any = await res.json().catch(() => null);
        const text = (data?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('').trim();
        if (!text) {
            const finish = String(data?.candidates?.[0]?.finishReason || '');
            return { ok: false, reason: 'empty', detail: 'Gemini tidak mengembalikan teks' + (finish ? ' (' + finish + ')' : '') + '.' };
        }
        return { ok: true, text, provider: 'utama' };
    }

    async function callGroq(prompt: string) {
        const key = env.GROQ_API_KEY;
        if (!key) return { ok: false, reason: 'missing', detail: 'GROQ_API_KEY belum diatur.' };
        const model = env.GROQ_MODEL || 'openai/gpt-oss-120b';
        let res: Response;
        try {
            res = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key }, body: JSON.stringify({ model, temperature: 0.2, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: 'Keluarkan hanya JSON valid.' }, { role: 'user', content: prompt }] }) });
        } catch (e) {
            return { ok: false, reason: 'network', detail: 'Gagal menghubungi layanan AI (Groq).' };
        }
        if (res.status === 429) return { ok: false, reason: 'limit', detail: 'Batas pemakaian Groq tercapai (429).' };
        if (!res.ok) {
            const body: any = await res.json().catch(() => null);
            const msg = String(body?.error?.message || body?.error || '').slice(0, 180);
            return { ok: false, reason: 'error', detail: 'Groq error ' + res.status + (msg ? ': ' + msg : '.') };
        }
        const data: any = await res.json().catch(() => null);
        const text = String(data?.choices?.[0]?.message?.content || '').trim();
        if (!text) return { ok: false, reason: 'empty', detail: 'Groq tidak mengembalikan teks.' };
        return { ok: true, text, provider: 'cadangan' };
    }

    async function generateSummary(u: any, trainingId: string, preId?: string | null, postId?: string | null, force = false) {
        const payload = await summaryPayload(u, trainingId, preId, postId);
        const fingerprint = await sha256(JSON.stringify({ t: payload.training, m: payload.metrics, p: payload.pairing, f: payload.forms.map((f: any) => ({ id: f.id, n: f.n, q: f.questions.map((q: any) => ({ id: q.id, a: q.answered, d: q.distribution, m: q.mean, s: q.sample_total })) })) }));
        const cacheKey = 'summaries/' + trainingId + '/' + fingerprint + '.json';
        if (!force) {
            const cached = await env.BUCKET.get(cacheKey);
            if (cached) { const body: any = await cached.json(); body.cached = true; return body; }
        }
        const prompt = summaryPrompt(payload);
        let result: any = await callGemini(prompt);
        let notice = '';
        let usedFallback = false;
        if (!result.ok) {
            const second = await callGroq(prompt);
            if (second.ok) { result = second; usedFallback = true; notice = 'Penyedia ringkasan utama sedang tidak tersedia. Ringkasan tetap dibuat dengan cara cadangan, sehingga hasilnya mungkin sedikit berbeda.'; }
            else {
                const ref = crypto.randomUUID().slice(0, 8);
                structured('error', 'summary.provider_failed', { ref, training_id: trainingId, gemini: result.reason, gemini_detail: result.detail, groq: second.reason, groq_detail: second.detail });
                if (result.reason === 'missing' && second.reason === 'missing') fail(503, 'Ringkasan otomatis belum aktif karena layanan AI belum dikonfigurasi. Hubungi pengelola sistem.');
                fail(503, 'Ringkasan otomatis belum bisa dibuat saat ini. Coba lagi, atau hubungi pengelola. Kode: ' + ref);
            }
        }
        let parsed: any;
        try { parsed = extractJson(result.text); } catch (e) {
            const ref = crypto.randomUUID().slice(0, 8);
            structured('error', 'summary.parse_failed', { ref, training_id: trainingId, provider: result.provider, chars: String(result.text || '').length });
            fail(502, 'Respons AI tidak bisa dibaca, jadi ringkasan belum dibuat. Coba lagi. Kode: ' + ref);
        }
        const summary = normalizeSummary(parsed, payload);
        const out = { ok: true, cached: false, fallback: usedFallback, notice, provider_label: usedFallback ? 'cadangan' : 'utama', generated_at: now(), source_generated_at: payload.generated_at, fingerprint, training: payload.training, metrics: payload.metrics, pairing: payload.pairing, forms: payload.forms.map((f: any) => ({ id: f.id, title: f.title, type: f.type, n: f.n, excluded: f.excluded, score_mean: f.score_mean, questions: f.questions.map((q: any) => ({ id: q.id, label: q.label, type: q.type, answered: q.answered, missing: q.missing, mean: q.mean, distribution: q.distribution })) })), summary };
        await env.BUCKET.put(cacheKey, JSON.stringify(out), { httpMetadata: { contentType: 'application/json' } });
        await purgeSummaryCache(trainingId, cacheKey);
        await log(u, 'report.summary', trainingId, usedFallback ? 'fallback' : 'primary');
        return out;
    }

    const sanitizeFilename = (name: string) => String(name ?? '').normalize('NFKC').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'lampiran';
    const safeJson = (value: unknown, fallback: unknown) => { try { return JSON.parse(String(value ?? '')); } catch { return fallback; } };
    const canManageRequests = (u: any) => u.role === 'admin' || u.role === 'pimpinan';
    const formatRequestStatusLabel = (status: string) => REQUEST_STATUS_LABELS[status as RequestStatus] ?? status;
    const logRequestNotification = async (requestId: string | null, channel: string, recipient: string, subject: string, body: string, status = 'logged', detail = '') => {
        await run('INSERT INTO request_notifications (id,request_id,channel,recipient,subject,body,status,detail,created_at) VALUES (?,?,?,?,?,?,?,?,?)', id(), requestId, channel, recipient, subject, body, status, detail, now());
    };
    const requestRow = async (rid: string) => {
        const row = await one(`SELECT r.*, s.name AS assigned_staff_name, s.username AS assigned_staff_username, rb.name AS reviewed_by_name, ab.name AS assigned_by_name
      FROM requests r
      LEFT JOIN members s ON s.id=r.assigned_staff_id
      LEFT JOIN members rb ON rb.id=r.reviewed_by
      LEFT JOIN members ab ON ab.id=r.assigned_by
      WHERE r.id=?`, rid);
        if (!row) return null;
        const [files, events, items] = await Promise.all([
            all('SELECT id,kind,filename,mime,size,created_at FROM request_files WHERE request_id=? ORDER BY created_at ASC', rid),
            all('SELECT id,actor_name,from_status,to_status,note,created_at FROM request_events WHERE request_id=? ORDER BY created_at ASC', rid),
            all(`SELECT si.*, f.title AS form_title, f.share_hash FROM service_items si LEFT JOIN forms f ON f.id=si.form_id WHERE si.request_id=? ORDER BY si.created_at ASC`, rid),
        ]);
        return { ...row, service_types: safeJson(row.service_types_json, []), files, events, items };
    };
    const transitionRequest = async (u: any, rid: string, to: RequestStatus, note = '') => {
        const row = await one('SELECT * FROM requests WHERE id=?', rid);
        if (!row) fail(404, 'Pengajuan tidak ditemukan.');
        const from = row.status as RequestStatus;
        if (from === to) return row;
        if (!canTransitionRequest(from, to)) fail(409, `Transisi status tidak diizinkan: ${from} -> ${to}.`);
        const time = now();
        const statements = [stmt('UPDATE requests SET status=?,updated_at=?,reviewed_by=COALESCE(reviewed_by,?),reviewed_at=CASE WHEN reviewed_at IS NULL AND ? IN (\'DITINJAU\',\'DITERIMA\',\'DITOLAK\') THEN ? ELSE reviewed_at END,completed_at=CASE WHEN ?=\'SELESAI\' THEN ? ELSE completed_at END WHERE id=?', to, time, u.id, to, time, to, time, rid), stmt('INSERT INTO request_events (id,request_id,actor_id,actor_name,from_status,to_status,note,created_at) VALUES (?,?,?,?,?,?,?,?)', id(), rid, u.id, u.name, from, to, note, time), auditStmt(u, 'request.status', rid, `${from}->${to}`)];
        if (to === 'DITOLAK') statements.push(stmt('UPDATE requests SET rejection_reason=?,updated_at=? WHERE id=?', note, time, rid));
        await db.batch(statements);
        await logRequestNotification(rid, 'status', row.email || row.whatsapp || row.full_name, 'Status pengajuan diperbarui', `Status pengajuan ${row.tracking_code} sekarang ${formatRequestStatusLabel(to)}.${note ? ' Catatan: ' + note : ''}`, 'logged', 'Status berubah di workspace.');
        return await one('SELECT * FROM requests WHERE id=?', rid);
    };

    type TrainingWhere = { sql: string; params: unknown[] };
    function accessClause(u: any): TrainingWhere {
        if (u.role === 'admin' || u.role === 'pimpinan')
            return { sql: '', params: [] };
        return { sql: '(t.created_by=? OR EXISTS (SELECT 1 FROM training_members tm WHERE tm.training_id=t.id AND tm.member_id=?))', params: [u.id, u.id] };
    }
    const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');
    const TRAINING_SORTS: Record<string, string> = {
        start_date: 't.start_date', end_date: 't.end_date', name: 't.name', program: 't.program', status: 't.status', location: 't.location', facilitator: 't.facilitator', creator: 'm.name', form_count: 'form_count', response_count: 'response_count',
        'details.category': "json_extract(t.details_json,'$.category')", 'details.grade_level': "json_extract(t.details_json,'$.grade_level')", 'details.organizer': "json_extract(t.details_json,'$.organizer')", 'details.method': "json_extract(t.details_json,'$.method')", 'details.scheme': "json_extract(t.details_json,'$.scheme')", 'details.participant_count': "CAST(json_extract(t.details_json,'$.participant_count') AS REAL)", 'details.price': "CAST(json_extract(t.details_json,'$.price') AS REAL)", 'details.duration': "CAST(json_extract(t.details_json,'$.duration') AS REAL)", 'details.start_time': "json_extract(t.details_json,'$.start_time')", 'details.end_time': "json_extract(t.details_json,'$.end_time')", 'details.timezone': "json_extract(t.details_json,'$.timezone')", 'details.pic': "json_extract(t.details_json,'$.pic')", 'details.co_trainer': "json_extract(t.details_json,'$.co_trainer')", 'details.description': "json_extract(t.details_json,'$.description')", 'details.documentation_url': "json_extract(t.details_json,'$.documentation_url')"
    };
    function trainingOrder(url: URL) {
        const expression = TRAINING_SORTS[url.searchParams.get('sort') ?? ''] ?? 't.start_date';
        const direction = url.searchParams.get('dir') === 'asc' ? 'ASC' : 'DESC';
        return `${expression} ${direction}, t.id ${direction}`;
    }
    function trainingWhere(u: any, url: URL): TrainingWhere {
        const conditions: string[] = [], params: unknown[] = [];
        const access = accessClause(u);
        if (access.sql) {
            conditions.push(access.sql);
            params.push(...access.params);
        }
        const archived = url.searchParams.get('archived');
        if (archived === 'only')
            conditions.push('t.archived=1');
        else if (archived !== 'all')
            conditions.push('t.archived=0');
        const year = url.searchParams.get('year') ?? '';
        if (/^\d{4}$/.test(year)) {
            conditions.push('t.start_date>=? AND t.start_date<?');
            params.push(year + '-01-01', String(Number(year) + 1) + '-01-01');
        }
        const from = url.searchParams.get('from') ?? '', to = url.searchParams.get('to') ?? '';
        if (/^\d{4}-\d{2}-\d{2}$/.test(from)) {
            conditions.push('t.start_date>=?');
            params.push(from);
        }
        if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
            conditions.push('t.start_date<=?');
            params.push(to);
        }
        const status = url.searchParams.get('status') ?? '', program = url.searchParams.get('program') ?? '', creator = url.searchParams.get('creator') ?? '';
        if ((STATUSES as readonly string[]).includes(status)) {
            conditions.push('t.status=?');
            params.push(status);
        }
        if ((PROGRAMS as readonly string[]).includes(program)) {
            conditions.push('t.program=?');
            params.push(program);
        }
        if (creator) {
            conditions.push('t.created_by=?');
            params.push(creator.slice(0, 80));
        }
        const q = clipSearchTerm((url.searchParams.get('q') ?? '').trim());
        if (q) {
            const pattern = clipSearchTerm(escapeLike(q), 47);
            const like = '%' + (pattern.endsWith('\\') ? pattern.slice(0, -1) : pattern) + '%';
            conditions.push("(t.name LIKE ? ESCAPE '\\' OR t.location LIKE ? ESCAPE '\\' OR t.facilitator LIKE ? ESCAPE '\\' OR t.program LIKE ? ESCAPE '\\' OR t.details_json LIKE ? ESCAPE '\\' OR m.name LIKE ? ESCAPE '\\' OR m.username LIKE ? ESCAPE '\\')");
            params.push(like, like, like, like, like, like, like);
        }
        return { sql: conditions.length ? 'WHERE ' + conditions.join(' AND ') : '', params };
    }
    const TRAINING_FROM = 'FROM trainings t LEFT JOIN members m ON m.id=t.created_by';
    const TRAINING_COLUMNS = `t.*,m.name AS creator_name,m.username AS creator_username,(SELECT COUNT(*) FROM forms f WHERE f.training_id=t.id) AS form_count,(SELECT COUNT(*) FROM responses r JOIN forms f ON f.id=r.form_id WHERE f.training_id=t.id AND r.expires_at>?) AS response_count`;
    function trainingRow(t: any) { return { ...t, details: JSON.parse(t.details_json ?? '{}'), details_json: undefined, banner: !!t.banner, archived: !!t.archived, creator_name: t.creator_name ?? '', creator_username: t.creator_username ?? '', form_count: Number(t.form_count ?? 0), response_count: Number(t.response_count ?? 0) }; }
    async function trainingList(u: any, url: URL) {
        const where = trainingWhere(u, url);
        const page = Math.max(1, Math.min(1000000, Number(url.searchParams.get('page')) || 1));
        const requested = Number(url.searchParams.get('page_size')) || 50;
        const pageSize = [25, 50, 100].includes(requested) ? requested : 50;
        const [count, rows] = await Promise.all([
            one(`SELECT COUNT(*) AS total ${TRAINING_FROM} ${where.sql}`, ...where.params),
            all(`SELECT ${TRAINING_COLUMNS} ${TRAINING_FROM} ${where.sql} ORDER BY ${trainingOrder(url)} LIMIT ? OFFSET ?`, now(), ...where.params, pageSize, (page - 1) * pageSize)
        ]);
        const total = Number(count?.total ?? 0);
        return { trainings: rows.map(trainingRow), total, page, page_size: pageSize, total_pages: Math.max(1, Math.ceil(total / pageSize)) };
    }
    async function trainingFacets(u: any) {
        const access = accessClause(u);
        const where = access.sql ? 'WHERE ' + access.sql : '';
        const activeWhere = access.sql ? `WHERE ${access.sql} AND t.archived=0` : 'WHERE t.archived=0';
        const [years, creators, totals, programs] = await Promise.all([
            all(`SELECT substr(t.start_date,1,4) AS year,SUM(CASE WHEN t.archived=0 THEN 1 ELSE 0 END) AS active_count,SUM(CASE WHEN t.archived=1 THEN 1 ELSE 0 END) AS archived_count FROM trainings t ${where} GROUP BY year ORDER BY year DESC`, ...access.params),
            all(`SELECT m.id,m.name,m.username,SUM(CASE WHEN t.archived=0 THEN 1 ELSE 0 END) AS active_count,SUM(CASE WHEN t.archived=1 THEN 1 ELSE 0 END) AS archived_count FROM trainings t JOIN members m ON m.id=t.created_by ${where} GROUP BY m.id,m.name,m.username ORDER BY m.name COLLATE NOCASE`, ...access.params),
            one(`SELECT COUNT(*) AS trainings,COALESCE(SUM((SELECT COUNT(*) FROM forms f WHERE f.training_id=t.id)),0) AS forms,COALESCE(SUM((SELECT COUNT(*) FROM responses r JOIN forms f ON f.id=r.form_id WHERE f.training_id=t.id AND r.expires_at>?)),0) AS responses,COALESCE(SUM(CAST(json_extract(t.details_json,'$.participant_count') AS INTEGER)),0) AS participants FROM trainings t ${activeWhere}`, now(), ...access.params),
            all(`SELECT t.program,COUNT(*) AS count FROM trainings t ${activeWhere} GROUP BY t.program ORDER BY count DESC`, ...access.params)
        ]);
        return { years: years.filter((y: any) => y.year), creators, totals, programs };
    }
    async function trainingExport(u: any, url: URL) {
        const where = trainingWhere(u, url), order = trainingOrder(url);
        const format = url.searchParams.get('format') === 'json' ? 'json' : 'csv';
        const base = `SELECT ${TRAINING_COLUMNS} ${TRAINING_FROM} ${where.sql} ORDER BY ${order}`;
        if (format === 'json') {
            const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
            const pageSize = Math.min(1000, Math.max(1, Number(url.searchParams.get('page_size')) || 1000));
            const [count, rows] = await Promise.all([
                one(`SELECT COUNT(*) AS total ${TRAINING_FROM} ${where.sql}`, ...where.params),
                all(`${base} LIMIT ? OFFSET ?`, now(), ...where.params, pageSize, (page - 1) * pageSize)
            ]);
            const total = Number(count?.total ?? 0);
            return json({ rows: rows.map((row: any) => trainingExportRecord(trainingRow(row) as Training)), total, page, page_size: pageSize, limited: total > 10000 });
        }
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
            async start(controller) {
                try {
                    controller.enqueue(encoder.encode('\ufeff' + TRAINING_EXPORT_COLUMNS.map(column => csvCell(column)).join(',') + '\r\n'));
                    let offset = 0;
                    while (true) {
                        const rows = await all(`${base} LIMIT ? OFFSET ?`, now(), ...where.params, 1000, offset);
                        if (!rows.length)
                            break;
                        const text = rows.map((row: any) => {
                            const record = trainingExportRecord(trainingRow(row) as Training);
                            return TRAINING_EXPORT_COLUMNS.map(column => csvCell(record[column])).join(',');
                        }).join('\r\n');
                        controller.enqueue(encoder.encode(text + '\r\n'));
                        offset += rows.length;
                        if (rows.length < 1000)
                            break;
                    }
                    controller.close();
                }
                catch (error) {
                    controller.error(error);
                }
            }
        });
        return new Response(stream, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="rekap-pelatihan-hrp-insight.csv"', 'Cache-Control': 'no-store' } });
    }
    async function importTrainings(u: any, request: Request) {
        requireEditor(u);
        const body = await readJson(request);
        const rows = z.array(z.record(z.string(), z.any())).min(1).max(100).parse(body.rows);
        const errors: { row: number; message: string }[] = [];
        const parsed: { id?: string; version?: number; data: any }[] = [];
        for (let i = 0; i < rows.length; i++) {
            try {
                const data = validateTraining(rows[i]);
                const rawId = typeof rows[i].id === 'string' ? rows[i].id : '';
                let version: number | undefined;
                if (rawId) {
                    const existing = await trainingAccess(u, rawId);
                    version = Number(rows[i].version);
                    if (!Number.isInteger(version) || version !== Number(existing.version))
                        throw new Error('Versi data berubah. Ekspor ulang sebelum import.');
                }
                parsed.push({ id: rawId || undefined, version, data });
            }
            catch (error) {
                if (error instanceof z.ZodError)
                    errors.push({ row: i + 2, message: 'Nama, program, dan status wajib diisi dengan nilai yang valid.' });
                else
                    errors.push({ row: i + 2, message: error instanceof Error ? error.message : 'Data tidak valid.' });
            }
        }
        if (errors.length)
            return json({ errors }, 422);
        const time = now(), statements: any[] = [];
        let created = 0, updated = 0;
        for (const item of parsed) {
            if (item.id) {
                statements.push(stmt('UPDATE trainings SET name=?,program=?,status=?,start_date=?,end_date=?,location=?,facilitator=?,details_json=?,version=version+1,updated_at=? WHERE id=? AND version=?', item.data.name, item.data.program, item.data.status, item.data.start_date, item.data.end_date, item.data.location, item.data.facilitator, JSON.stringify(item.data.details), time, item.id, item.version));
                updated++;
            }
            else {
                statements.push(stmt('INSERT INTO trainings (id,name,program,status,start_date,end_date,location,facilitator,details_json,created_by,version,created_at,updated_at,archived) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', id(), item.data.name, item.data.program, item.data.status, item.data.start_date, item.data.end_date, item.data.location, item.data.facilitator, JSON.stringify(item.data.details), u.id, 1, time, time, 0));
                created++;
            }
        }
        statements.push(auditStmt(u, 'training.import', null, `${created} dibuat, ${updated} diperbarui`));
        await db.batch(statements);
        return json({ created, updated });
    }
    async function archiveTrainings(u: any, request: Request) {
        requireAdmin(u);
        requireRecent(u);
        const body = await readJson(request), archived = body.archived ? 1 : 0;
        const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((value: unknown) => typeof value === 'string' && value.length <= 80))].slice(0, 500) : [];
        const time = now();
        let updated = 0;
        if (ids.length) {
            for (let i = 0; i < ids.length; i += 90) {
                const part = ids.slice(i, i + 90);
                const result = await run(`UPDATE trainings SET archived=?,version=version+1,updated_at=? WHERE id IN (${part.map(() => '?').join(',')})`, archived, time, ...part);
                updated += Number(result.meta.changes ?? 0);
            }
        }
        else if (/^\d{4}$/.test(String(body.year ?? ''))) {
            const result = await run('UPDATE trainings SET archived=?,version=version+1,updated_at=? WHERE start_date>=? AND start_date<?', archived, time, String(body.year) + '-01-01', String(Number(body.year) + 1) + '-01-01');
            updated = Number(result.meta.changes ?? 0);
        }
        else
            fail(400, 'Pilih kegiatan atau tahun yang akan diarsipkan.');
        await log(u, archived ? 'training.archive' : 'training.restore', null, `${updated} kegiatan`);
        return json({ updated });
    }
    async function handle(request: Request): Promise<Response> {
        const url = new URL(request.url), parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean), method = request.method;
        if (!db)
            fail(503, 'Penyimpanan tidak tersedia. Coba lagi.');
        if (!['GET', 'HEAD'].includes(method))
            requireMutationOrigin(request, env.APP_ORIGIN);
        const body = async () => readJson(request);
        if (parts[0] === 'session' && method === 'GET') {
            const ws = await one('SELECT * FROM workspace WHERE id=?', 'hrportal');
            const u = await getSession(request);
            return json({ needs_setup: !ws, setup_code_required: !ws && !!env.SETUP_CODE, user: u ? safeMember(u) : null, workspace: u ? ws : null });
        }
        if (parts[0] === 'health' && method === 'GET') {
            await one('SELECT 1');
            return json({ ok: true, service: 'hrp-insight', time: now() });
        }
        if (parts[0] === 'setup' && method === 'POST') {
            const codeMode = env.SETUP_MODE === 'code';
            if (env.SETUP_MODE !== 'owner-private' && !codeMode)
                fail(403, 'Penyiapan awal hanya untuk pemilik situs.');
            if (codeMode) {
                if (!env.SETUP_CODE || env.SETUP_CODE.length < 16)
                    fail(503, 'SETUP_CODE belum dikonfigurasi (minimal 16 karakter).');
            }
            else if (!request.headers.get('oai-authenticated-user-id'))
                fail(403, 'Penyiapan awal hanya untuk pemilik situs.');
            if (await one('SELECT 1 FROM workspace WHERE id=?', 'hrportal'))
                fail(409, 'Admin sudah dibuat. Masuk.');
            await rate('setup', 5);
            const b = await body();
            if (env.SETUP_CODE) {
                const expected = await keyedHash(env.DATA_KEY, 'setup:' + env.SETUP_CODE);
                const provided = await keyedHash(env.DATA_KEY, 'setup:' + String(b.setup_code ?? ''));
                if (expected.length !== provided.length || expected !== provided)
                    fail(403, 'Kode penyiapan tidak sesuai.');
            }
            const c = credentials.parse(b);
            assertPassword(c.password, c.username);
            const name = z.string().trim().min(1).max(100).parse(b.name);
            const mid = id(), time = now();
            await db.batch([stmt('INSERT INTO members (id,username,password_hash,name,role,created_at) VALUES (?,?,?,?,?,?)', mid, c.username, await hashPassword(c.password), name, 'admin', time), stmt('INSERT INTO workspace (id,name,owner_id,created_at) VALUES (?,?,?,?)', 'hrportal', 'HRP Insight', mid, time), auditStmt({ id: mid, name }, 'workspace.setup', 'hrportal')]);
            return loginResponse({ id: mid });
        }
        if (parts[0] === 'login' && method === 'POST') {
            const b = await body();
            const c = credentials.parse(b);
            const loginIp = request.headers.get('cf-connecting-ip') ?? 'unknown';
            await rate('login-ip:' + loginIp, 20);
            await rate('login-user:' + c.username, 60);
            await rateCheck('login-fail:' + loginIp + ':' + c.username, 5, 1800);
            await rateCheck('login-fail-user:' + c.username, 25, 1800);
            const bumpFail = async () => { await rateBump('login-fail:' + loginIp + ':' + c.username, 1800); await rateBump('login-fail-user:' + c.username, 1800); };
            const u = await one('SELECT * FROM members WHERE username=?', c.username);
            const dummy = 'scrypt:16384:8:5:0000000000000000000000000000000000000000000000000000000000000000:0000000000000000000000000000000000000000000000000000000000000000';
            const valid = await verifyPassword(c.password, u?.password_hash ?? dummy);
            if (!u || !valid || !u.active) {
                await bumpFail();
                await log(null, 'auth.failed', null);
                fail(401, 'Username atau sandi tidak sesuai.');
            }
            if (u.totp_cipher) {
                if (!b.otp)
                    fail(422, 'Masukkan kode autentikator.');
                try {
                    await checkTotp(u, String(b.otp));
                }
                catch (e) {
                    await bumpFail();
                    throw e;
                }
            }
            if (Math.random() < 0.05)
                await housekeeping();
            await log(u, 'auth.login', u.id);
            return loginResponse(u);
        }
        if (parts[0] === 'public' && parts[1] === 'landing') {
            await rate('landing:' + (request.headers.get('cf-connecting-ip') ?? 'unknown'), 200, 60);
            const ws = await one('SELECT name,landing_request_url,landing_feedback_url,privacy_notice,privacy_contact FROM workspace WHERE id=?', 'hrportal');
            return json({ name: ws?.name ?? 'HRP Insight', request_url: safeUrl(ws?.landing_request_url), feedback_url: safeUrl(ws?.landing_feedback_url), privacy_notice: ws?.privacy_notice ?? '', privacy_contact: ws?.privacy_contact ?? '' });
        }
        if (parts[0] === 'public' && parts[1] === 'request-status' && parts[2] && method === 'GET') {
            await rate('request-status:' + (request.headers.get('cf-connecting-ip') ?? 'unknown'), 120, 60);
            const row = await one(`SELECT r.id,r.tracking_code,r.status,r.full_name,r.institution_name,r.requested_activity,r.preferred_date,r.created_at,r.updated_at,r.completed_at,r.rejection_reason
        FROM requests r WHERE r.status_token=?`, parts[2]);
            if (!row) fail(404, 'Pengajuan tidak ditemukan.');
            const events = await all('SELECT from_status,to_status,note,created_at FROM request_events WHERE request_id=? ORDER BY created_at ASC', row.id);
            return json({ request: { ...row, status_label: formatRequestStatusLabel(row.status) }, events });
        }
        if (parts[0] === 'public' && parts[1] === 'request' && method === 'POST') {
            await rate('public-request:' + (request.headers.get('cf-connecting-ip') ?? 'unknown'), 10, 3600);
            const contentType = request.headers.get('content-type') ?? '';
            if (contentType.includes('multipart/form-data')) {
                if (Number(request.headers.get('content-length') ?? 0) > 15 * 1024 * 1024) fail(413, 'Ukuran pengajuan terlalu besar.');
                const formData = await request.formData().catch(() => null);
                if (!formData) fail(400, 'Format pengajuan tidak valid.');
                if (String(formData.get('hp') ?? '')) fail(400, 'Pengiriman gagal. Muat ulang halaman.');
                const raw = {
                    hp: String(formData.get('hp') ?? ''),
                    full_name: String(formData.get('full_name') ?? ''),
                    institution_origin: String(formData.get('institution_origin') ?? ''),
                    whatsapp: String(formData.get('whatsapp') ?? ''),
                    email: String(formData.get('email') ?? ''),
                    position: String(formData.get('position') ?? ''),
                    institution_name: String(formData.get('institution_name') ?? ''),
                    general_purpose: String(formData.get('general_purpose') ?? ''),
                    specific_purpose: String(formData.get('specific_purpose') ?? ''),
                    expectations: String(formData.get('expectations') ?? ''),
                    requested_activity: String(formData.get('requested_activity') ?? ''),
                    preferred_date: String(formData.get('preferred_date') ?? ''),
                    audience: String(formData.get('audience') ?? ''),
                    participant_count: Number(formData.get('participant_count') ?? 0),
                    service_types: formData.getAll('service_types').map(value => String(value)),
                    hrp_contact: String(formData.get('hrp_contact') ?? ''),
                    signature_name: String(formData.get('signature_name') ?? ''),
                };
                const p = publicRequestSchema.parse(raw);
                const attachment = formData.get('attachment');
                const signature = formData.get('signature');
                const saveFile = async (file: FormDataEntryValue | null, kind: 'attachment' | 'signature') => {
                    if (!(file instanceof File) || !file.name || file.size === 0) {
                        if (kind === 'signature') fail(400, 'Tanda tangan wajib diunggah.');
                        return null;
                    }
                    const max = kind === 'signature' ? 2 * 1024 * 1024 : 10 * 1024 * 1024;
                    if (file.size > max) fail(413, kind === 'signature' ? 'Ukuran tanda tangan maksimal 2 MB.' : 'Ukuran lampiran maksimal 10 MB.');
                    const bytes = new Uint8Array(await file.arrayBuffer());
                    const mime = detectMedia(bytes) ?? file.type ?? 'application/octet-stream';
                    const allowed = kind === 'signature' ? ['image/png', 'image/jpeg', 'image/webp'] : ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
                    if (!allowed.includes(mime)) fail(415, kind === 'signature' ? 'Tanda tangan harus PNG, JPG, atau WebP.' : 'Lampiran harus PDF, PNG, JPG, atau WebP.');
                    const fid = id();
                    const key = `requests/${kind}/${fid}-${sanitizeFilename(file.name)}`;
                    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: mime } });
                    return { id: fid, key, filename: sanitizeFilename(file.name), mime, size: file.size, kind };
                };
                const signatureFile = await saveFile(signature, 'signature');
                const attachmentFile = attachment instanceof File && attachment.size > 0 ? await saveFile(attachment, 'attachment') : null;
                const rid = id(), time = now(), statusToken = randomToken();
                try {
                    let trackingCode = '';
                    for (let attempt = 0; attempt < 3; attempt++) {
                        trackingCode = await nextTrackingCode('requests', 'HRP');
                        try {
                            const statements = [
                                stmt('INSERT INTO requests (id,tracking_code,status_token,status,full_name,institution_origin,whatsapp,email,position,institution_name,general_purpose,specific_purpose,expectations,requested_activity,preferred_date,audience,participant_count,service_types_json,hrp_contact,signature_name,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', rid, trackingCode, statusToken, 'DIAJUKAN', p.full_name, p.institution_origin, p.whatsapp, p.email, p.position, p.institution_name, p.general_purpose, p.specific_purpose, p.expectations, p.requested_activity, p.preferred_date, p.audience, p.participant_count, JSON.stringify(p.service_types), p.hrp_contact, p.signature_name, time, time),
                                stmt('INSERT INTO request_events (id,request_id,actor_id,actor_name,from_status,to_status,note,created_at) VALUES (?,?,?,?,?,?,?,?)', id(), rid, null, p.full_name, '', 'DIAJUKAN', 'Pengajuan diterima.', time),
                            ];
                            if (signatureFile) statements.push(stmt('INSERT INTO request_files (id,request_id,kind,key,filename,mime,size,created_at) VALUES (?,?,?,?,?,?,?,?)', signatureFile.id, rid, signatureFile.kind, signatureFile.key, signatureFile.filename, signatureFile.mime, signatureFile.size, time));
                            if (attachmentFile) statements.push(stmt('INSERT INTO request_files (id,request_id,kind,key,filename,mime,size,created_at) VALUES (?,?,?,?,?,?,?,?)', attachmentFile.id, rid, attachmentFile.kind, attachmentFile.key, attachmentFile.filename, attachmentFile.mime, attachmentFile.size, time));
                            for (const serviceType of p.service_types) {
                                if (serviceType === 'pre_post_test') {
                                    const pair = id();
                                    statements.push(stmt('INSERT INTO service_items (id,request_id,kind,name,status,pair_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', id(), rid, 'pre_test', 'Pre-test', 'PENDING', pair, time, time));
                                    statements.push(stmt('INSERT INTO service_items (id,request_id,kind,name,status,pair_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', id(), rid, 'post_test', 'Post-test', 'PENDING', pair, time, time));
                                } else {
                                    const label = REQUEST_SERVICE_TYPES.find(item => item.value === serviceType)?.label ?? serviceType;
                                    statements.push(stmt('INSERT INTO service_items (id,request_id,kind,name,status,pair_key,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)', id(), rid, serviceType, label, 'PENDING', '', time, time));
                                }
                            }
                            statements.push(auditStmt(null, 'request.submit', rid, `${p.requested_activity.slice(0, 120)} [${trackingCode}]`));
                            await db.batch(statements);
                            break;
                        } catch (error) {
                            if (/unique|constraint/i.test(String(error)) && attempt < 2) continue;
                            throw error;
                        }
                    }
                    const statusUrl = `/pengajuan/status/${statusToken}`;
                    await logRequestNotification(rid, 'status_page', p.email || p.whatsapp || p.full_name, 'Pengajuan diterima', `Kode ${trackingCode}. Lacak di ${statusUrl}`, 'logged', 'Halaman status publik dibuat.');
                    structured('info', 'public_request.accepted', { request_id: rid, tracking_code: trackingCode });
                    return json({ ok: true, tracking_code: trackingCode, status_token: statusToken, status_url: statusUrl }, 201);
                } catch (error) {
                    if (error instanceof HttpError || error instanceof z.ZodError) throw error;
                    structured('error', 'public_request.failed', { error: error instanceof Error ? error.name : 'Unknown', detail: error instanceof Error ? error.message : String(error) });
                    fail(503, 'Pengajuan gagal dikirim, coba lagi.');
                }
            }
            // Backward-compatible legacy JSON request (Phase 0 form)
            const b = await body();
            if (b?.hp)
                fail(400, 'Pengiriman gagal. Muat ulang halaman.');
            const p = publicRequestInput.parse(b);
            const rid = id(), time = now();
            try {
                let trackingCode = '';
                for (let attempt = 0; attempt < 3; attempt++) {
                    trackingCode = await nextTrackingCode('activity_requests', 'HRP');
                    try {
                        await db.batch([stmt('INSERT INTO activity_requests (id,name,unit,position,contact,topic,participant_count,preferred_date,reason,status,tracking_code,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', rid, p.name, p.unit, p.position, p.contact, p.topic, p.participant_count ?? null, p.preferred_date, p.reason, 'new', trackingCode, time), auditStmt(null, 'request.submit', rid, `${p.topic.slice(0, 120)} [${trackingCode}]`)]);
                        break;
                    }
                    catch (error) {
                        if (/unique|constraint/i.test(String(error)) && attempt < 2)
                            continue;
                        throw error;
                    }
                }
                structured('info', 'public_request.accepted', { request_id: rid, tracking_code: trackingCode });
                return json({ ok: true, tracking_code: trackingCode }, 201);
            }
            catch (error) {
                if (error instanceof HttpError || error instanceof z.ZodError)
                    throw error;
                structured('error', 'public_request.failed', { error: error instanceof Error ? error.name : 'Unknown', detail: error instanceof Error ? error.message : String(error) });
                fail(503, 'Pengajuan gagal dikirim, coba lagi.');
            }
        }
        if (parts[0] === 'public' && parts[1] === 'feedback' && method === 'POST') {
            await rate('public-feedback:' + (request.headers.get('cf-connecting-ip') ?? 'unknown'), 30, 3600);
            const b = await body();
            if (b?.hp)
                fail(400, 'Pengiriman gagal. Muat ulang halaman.');
            const p = publicFeedbackInput.parse(b);
            const rid = id(), time = now();
            try {
                let trackingCode = '';
                for (let attempt = 0; attempt < 3; attempt++) {
                    trackingCode = await nextTrackingCode('public_feedback', 'MAS');
                    try {
                        await db.batch([stmt('INSERT INTO public_feedback (id,name,contact,training,message,status,tracking_code,created_at) VALUES (?,?,?,?,?,?,?,?)', rid, p.name, p.contact, p.training, p.message, 'new', trackingCode, time), auditStmt(null, 'feedback.submit', rid, `${p.training.slice(0, 120)} [${trackingCode}]`)]);
                        break;
                    }
                    catch (error) {
                        if (/unique|constraint/i.test(String(error)) && attempt < 2)
                            continue;
                        throw error;
                    }
                }
                structured('info', 'public_feedback.accepted', { feedback_id: rid, tracking_code: trackingCode });
                return json({ ok: true, tracking_code: trackingCode }, 201);
            }
            catch (error) {
                if (error instanceof HttpError || error instanceof z.ZodError)
                    throw error;
                structured('error', 'public_feedback.failed', { error: error instanceof Error ? error.name : 'Unknown', detail: error instanceof Error ? error.message : String(error) });
                fail(503, 'Masukan gagal dikirim, coba lagi.');
            }
        }
        if (parts[0] === 'public') {
            const fid = parts[1];
            await rate('public:' + (request.headers.get('cf-connecting-ip') ?? 'unknown'), 200, 60);
            const f = await publicForm(request, fid);
            const ws = await one('SELECT privacy_notice,privacy_contact,retention_days,name FROM workspace WHERE id=?', 'hrportal');
            if (method === 'GET' && parts[2] === 'banner') { const item = f.training_banner ? JSON.parse(f.training_banner) as { key: string; mime: string; size: number } : null; if (!item?.key)
                fail(404, 'Gambar tidak ditemukan.');
                const file = await env.BUCKET.get(item.key);
                if (!file)
                    fail(404, 'Gambar tidak tersedia.');
                return new Response(file.body, { headers: { 'Content-Type': item.mime, 'Content-Length': String(item.size), 'Content-Security-Policy': "default-src 'none'; sandbox" } });
            }
            if (method === 'GET' && parts.length === 2)
                return json({ id: f.id, title: f.title, description: f.description, training_name: f.training_name, banner: !!f.training_banner, revision: f.revision, questions: publicQuestions(JSON.parse(f.questions_json)), privacy: ws, expires_at: f.expires_at });
            if (method === 'POST' && parts[2] === 'responses') {
                await rate('submit:' + (request.headers.get('cf-connecting-ip') ?? 'unknown') + ':' + fid, 30, 600);
                const b = await body();
                if (b.hp) fail(400, 'Pengiriman gagal. Muat ulang halaman.');
                if (b.consent !== true)
                    fail(400, 'Persetujuan penggunaan data diperlukan.');
                const requestId = z.string().uuid().parse(b.request_id);
                if (b.revision !== f.revision)
                    fail(409, 'Formulir telah diperbarui. Muat ulang sebelum mengirim.');
                const previous = await one('SELECT receipt FROM responses WHERE form_id=? AND request_id=?', fid, requestId);
                if (previous)
                    return json(previous);
                let answers;
                try {
                    answers = validateAnswers(JSON.parse(f.questions_json), b.answers);
                }
                catch (e) {
                    fail(400, e instanceof Error ? e.message : 'Jawaban tidak valid.');
                }
                const pairValue = f.pair_question_id ? answers![f.pair_question_id] : null;
                if (f.pair_question_id && (typeof pairValue !== 'string' || !pairValue.trim()))
                    fail(400, 'Lengkapi jawaban untuk pencocokan.');
                const rid = id(), participantKey = pairValue ? await keyedHash(env.DATA_KEY, 'pair:' + f.training_id + ':' + normalize(pairValue as string)) : await keyedHash(env.DATA_KEY, 'response:' + rid);
                const score = computeScore(JSON.parse(f.questions_json), answers!);
                const receipt = randomToken().slice(0, 16).toUpperCase();
                const time = now(), expiry = new Date(Date.now() + ws.retention_days * 86400000).toISOString();
                try {
                    const r = await db.batch([stmt('INSERT INTO responses (id,form_id,participant_key,pairing_basis,answers_cipher,score,max_score,request_id,receipt,consent_at,privacy_snapshot,expires_at,submitted_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM forms f JOIN trainings t ON t.id=f.training_id WHERE f.id=? AND f.status=? AND f.revision=? AND (f.expires_at IS NULL OR f.expires_at>?) AND t.archived=0)', rid, fid, participantKey, pairValue ? 'field' : 'none', await encrypt(env.DATA_KEY, answers, 'answers:' + rid), score.score, score.max_score, requestId, receipt, time, JSON.stringify(ws), expiry, time, fid, 'published', b.revision, time), stmt('UPDATE forms SET locked_at=COALESCE(locked_at,?) WHERE id=? AND EXISTS (SELECT 1 FROM responses WHERE id=?)', time, fid, rid)]);
                    if (!r[0].meta.changes)
                        fail(409, 'Formulir berubah atau sudah ditutup. Jawaban belum dikirim.');
                }
                catch (e) {
                    if (e instanceof HttpError)
                        throw e;
                    const duplicate = await one('SELECT receipt FROM responses WHERE form_id=? AND request_id=?', fid, requestId);
                    if (duplicate)
                        return json(duplicate);
                    if (String(e).includes('UNIQUE'))
                        fail(409, 'Kode pencocokan ini sudah dipakai.');
                    throw e;
                }
                return json({ receipt }, 201);
            }
            if (method === 'GET' && parts[2] === 'media')
                return mediaResponse(parts[3], fid);
            fail(404, 'Halaman tidak ditemukan.');
        }
        if (parts[0] === 'blog' && parts[1] !== 'admin' && method === 'GET') {
            await rate('blog:' + (request.headers.get('cf-connecting-ip') ?? 'unknown'), 300, 60);
            if (parts[1] === 'media' && parts[2])
                return blogPublicMedia(parts[2]);
            if (parts[1] === 'sitemap' && parts.length === 2) {
                const rows = await all(`SELECT slug,updated_at,published_at FROM blog_posts WHERE status='published' AND published_at IS NOT NULL AND deleted_at IS NULL ORDER BY published_at DESC`);
                return json({ posts: rows });
            }
            if (parts.length === 1 || (parts[1] === 'posts' && parts.length === 2)) {
                const search = String(url.searchParams.get('q') ?? '').trim().slice(0, 120);
                const category = String(url.searchParams.get('category') ?? '').trim().slice(0, 100);
                const tag = String(url.searchParams.get('tag') ?? '').trim().slice(0, 100);
                const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
                const limit = Math.min(24, Math.max(1, Number(url.searchParams.get('limit') ?? 9) || 9));
                const where = [`p.status='published'`, 'p.published_at IS NOT NULL', 'p.deleted_at IS NULL'];
                const args: unknown[] = [];
                if (search) {
                    where.push('(LOWER(p.title) LIKE ? OR LOWER(p.excerpt) LIKE ? OR LOWER(p.content_md) LIKE ?)');
                    const term = `%${search.toLowerCase()}%`;
                    args.push(term, term, term);
                }
                if (category) { where.push('c.slug=?'); args.push(category); }
                if (tag) {
                    where.push('EXISTS (SELECT 1 FROM blog_post_tags pt JOIN blog_tags t ON t.id=pt.tag_id WHERE pt.post_id=p.id AND t.slug=?)');
                    args.push(tag);
                }
                const clause = where.join(' AND ');
                const total = Number((await one(`SELECT COUNT(*) AS c FROM blog_posts p LEFT JOIN blog_categories c ON c.id=p.category_id WHERE ${clause}`, ...args))?.c ?? 0);
                const rows = await all(`SELECT p.*,c.name AS category_name,c.slug AS category_slug FROM blog_posts p LEFT JOIN blog_categories c ON c.id=p.category_id WHERE ${clause} ORDER BY p.published_at DESC,p.created_at DESC LIMIT ? OFFSET ?`, ...args, limit, (page - 1) * limit);
                const tags = await blogTagRows(rows.map((row: any) => String(row.id)));
                return json({
                    posts: rows.map((row: any) => formatBlogPost(row, tags)),
                    total,
                    page,
                    pages: Math.max(1, Math.ceil(total / limit)),
                    categories: await all('SELECT name,slug FROM blog_categories ORDER BY name'),
                    tags: await all('SELECT name,slug FROM blog_tags ORDER BY name'),
                });
            }
            if (parts[1] === 'posts' && parts[2] && parts.length === 3) {
                const slug = decodeURIComponent(parts[2]);
                const row = await one(`SELECT p.*,c.name AS category_name,c.slug AS category_slug FROM blog_posts p LEFT JOIN blog_categories c ON c.id=p.category_id WHERE p.slug=? AND p.status='published' AND p.published_at IS NOT NULL AND p.deleted_at IS NULL`, slug);
                if (!row)
                    fail(404, 'Artikel tidak ditemukan.');
                const post = formatBlogPost(row, await blogTagRows([String(row.id)]));
                const relatedRows = await all(`SELECT p.*,c.name AS category_name,c.slug AS category_slug FROM blog_posts p LEFT JOIN blog_categories c ON c.id=p.category_id WHERE p.id<>? AND p.status='published' AND p.published_at IS NOT NULL AND p.deleted_at IS NULL ORDER BY (p.category_id=?) DESC,p.published_at DESC LIMIT 3`, row.id, row.category_id ?? '');
                const relatedTags = await blogTagRows(relatedRows.map((related: any) => String(related.id)));
                return json({ post, related: relatedRows.map((related: any) => formatBlogPost(related, relatedTags)) });
            }
            fail(404, 'Halaman tidak ditemukan.');
        }
        const u = await requireUser(request);
        if (u.must_change_password && !['session', 'account', 'logout'].includes(parts[0]))
            fail(403, 'Ganti sandi sementara Anda sebelum melanjutkan.');
        if (!['GET', 'HEAD'].includes(method))
            await rate('write:' + u.id, 180, 60);
        if (parts[0] === 'blog' && parts[1] === 'admin') {
            requireDataAccess(u);
            if (parts[2] === 'media' && method === 'POST') {
                const max = 10 * 1024 * 1024;
                if (Number(request.headers.get('content-length') ?? 0) > max)
                    fail(413, 'Ukuran gambar maksimal 10 MB.');
                const data = await (await boundedMediaRequest(request, max)).formData();
                const file = data.get('file');
                if (!(file instanceof File) || file.size < 1 || file.size > max)
                    fail(400, 'Pilih file gambar maksimal 10 MB.');
                const bytes = new Uint8Array(await file.arrayBuffer());
                const mime = detectMedia(bytes);
                if (!mime?.startsWith('image/'))
                    fail(415, 'Gunakan foto PNG, JPG, atau WebP.');
                const postId = String(data.get('post_id') ?? '') || null;
                if (postId && !await one('SELECT 1 FROM blog_posts WHERE id=? AND deleted_at IS NULL', postId))
                    fail(400, 'Artikel tidak ditemukan.');
                const mid = id(), key = 'blog/' + (postId ?? 'draft') + '/' + mid;
                await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: mime } });
                try {
                    await run('INSERT INTO blog_media (id,key,mime,size,post_id,uploaded_by,created_at) VALUES (?,?,?,?,?,?,?)', mid, key, mime, file.size, postId, u.id, now());
                }
                catch (error) {
                    await env.BUCKET.delete(key);
                    throw error;
                }
                await log(u, 'blog.media.upload', mid);
                return json({ id: mid, key, mime, size: file.size, url: `/api/blog/media/${mid}` }, 201);
            }
            if (parts[2] === 'posts') {
                if (parts.length === 3 && method === 'GET') {
                    const rows = await all(`SELECT p.*,c.name AS category_name,c.slug AS category_slug FROM blog_posts p LEFT JOIN blog_categories c ON c.id=p.category_id WHERE p.deleted_at IS NULL ORDER BY p.updated_at DESC`);
                    const tags = await blogTagRows(rows.map((row: any) => String(row.id)));
                    return json({ posts: rows.map((row: any) => formatBlogPost(row, tags)), categories: await all('SELECT id,name,slug FROM blog_categories ORDER BY name'), tags: await all('SELECT id,name,slug FROM blog_tags ORDER BY name') });
                }
                if (parts.length === 4 && method === 'GET') {
                    const post = await blogPostById(parts[3]);
                    if (!post)
                        fail(404, 'Artikel tidak ditemukan.');
                    return json({ post });
                }
                const writePost = async (existingId: string | null) => {
                    const b = blogPostInput.parse(await body());
                    const cover = await blogCover(b.cover_media_id);
                    const category = await upsertBlogTerm('blog_categories', b.category);
                    const tagIds: string[] = [];
                    const seen = new Set<string>();
                    for (const name of b.tags) {
                        const key = name.toLowerCase();
                        if (seen.has(key))
                            continue;
                        seen.add(key);
                        const term = await upsertBlogTerm('blog_tags', name);
                        if (term)
                            tagIds.push(String(term.id));
                    }
                    const requestedSlug = String(b.slug ?? b.title).toLowerCase();
                    if (RESERVED_BLOG_SLUGS.has(requestedSlug) || RESERVED_BLOG_SLUGS.has(slugify(requestedSlug)))
                        fail(400, 'Slug ini digunakan oleh halaman sistem. Pilih slug lain.');
                    const slug = await uniqueBlogSlug(
                        async (candidate, current) => Boolean(await one('SELECT 1 FROM blog_posts WHERE slug=? AND id<>?', candidate, current)),
                        b.slug ?? b.title,
                        existingId ?? '',
                    );
                    const time = now(), postId = existingId ?? id();
                    const publishedAt = b.status === 'published'
                        ? (b.published_at || time.slice(0, 10))
                        : (b.published_at || null);
                    const coreValues = [slug, b.title, b.excerpt, b.content_md, cover.key, cover.mime, b.cover_media_id ?? null, b.author, category?.id ?? null, b.status, publishedAt];
                    if (existingId) {
                        await db.batch([
                            stmt('UPDATE blog_posts SET slug=?,title=?,excerpt=?,content_md=?,cover_key=?,cover_mime=?,cover_media_id=?,author=?,category_id=?,status=?,published_at=?,updated_by=?,updated_at=? WHERE id=? AND deleted_at IS NULL', ...coreValues, u.id, time, postId),
                            stmt('DELETE FROM blog_post_tags WHERE post_id=?', postId),
                            ...tagIds.map(tagId => stmt('INSERT INTO blog_post_tags (post_id,tag_id) VALUES (?,?)', postId, tagId)),
                            stmt('UPDATE blog_media SET post_id=? WHERE id=?', postId, b.cover_media_id ?? ''),
                            auditStmt(u, 'blog.update', postId, b.title.slice(0, 120)),
                        ]);
                    }
                    else {
                        await db.batch([
                            stmt('INSERT INTO blog_posts (id,slug,title,excerpt,content_md,cover_key,cover_mime,cover_media_id,author,category_id,status,published_at,created_by,updated_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', postId, ...coreValues, u.id, u.id, time, time),
                            ...tagIds.map(tagId => stmt('INSERT INTO blog_post_tags (post_id,tag_id) VALUES (?,?)', postId, tagId)),
                            stmt('UPDATE blog_media SET post_id=? WHERE id=?', postId, b.cover_media_id ?? ''),
                            auditStmt(u, 'blog.create', postId, b.title.slice(0, 120)),
                        ]);
                    }
                    return blogPostById(postId);
                };
                if (parts.length === 3 && method === 'POST') {
                    const post = await writePost(null);
                    structured('info', 'blog.post_created', { post_id: post?.id, status: post?.status });
                    return json({ post }, 201);
                }
                if (parts.length === 4 && method === 'PUT') {
                    const current = await one('SELECT 1 FROM blog_posts WHERE id=? AND deleted_at IS NULL', parts[3]);
                    if (!current)
                        fail(404, 'Artikel tidak ditemukan.');
                    const post = await writePost(parts[3]);
                    return json({ post });
                }
                if (parts.length === 5 && parts[4] === 'status' && method === 'POST') {
                    const current = await one('SELECT * FROM blog_posts WHERE id=? AND deleted_at IS NULL', parts[3]);
                    if (!current)
                        fail(404, 'Artikel tidak ditemukan.');
                    const b = blogStatusInput.parse(await body());
                    const publishedAt = b.status === 'published'
                        ? (b.published_at || now().slice(0, 10))
                        : (b.published_at || current.published_at);
                    await db.batch([
                        stmt('UPDATE blog_posts SET status=?,published_at=?,updated_by=?,updated_at=? WHERE id=?', b.status, publishedAt, u.id, now(), parts[3]),
                        auditStmt(u, `blog.status.${b.status}`, parts[3]),
                    ]);
                    return json({ post: await blogPostById(parts[3]) });
                }
                if (parts.length === 4 && method === 'DELETE') {
                    const current = await one('SELECT 1 FROM blog_posts WHERE id=? AND deleted_at IS NULL', parts[3]);
                    if (!current)
                        fail(404, 'Artikel tidak ditemukan.');
                    await db.batch([
                        stmt('UPDATE blog_posts SET deleted_at=?,updated_by=?,updated_at=? WHERE id=?', now(), u.id, now(), parts[3]),
                        auditStmt(u, 'blog.delete', parts[3]),
                    ]);
                    return json({ ok: true });
                }
            }
            fail(404, 'Halaman tidak ditemukan.');
        }
        if (parts[0] === 'logout' && method === 'POST') {
            await run('DELETE FROM sessions WHERE hash=?', u.hash);
            await log(u, 'auth.logout', u.id);
            return jsonCookie({ ok: true }, '', 0);
        }
        if (parts[0] === 'reauth' && method === 'POST') {
            const b = await body();
            await rate('reauth:' + u.id, 6);
            if (!await verifyPassword(String(b.password ?? ''), u.password_hash))
                fail(401, 'Sandi tidak sesuai.');
            if (u.totp_cipher)
                await checkTotp(u, String(b.otp ?? ''));
            await run('UPDATE sessions SET reauth_at=? WHERE hash=?', Date.now(), u.hash);
            return json({ ok: true });
        }
        if (parts[0] === 'account' && method === 'POST') {
            const b = await body();
            await rate('account:' + u.id, 6);
            if (!await verifyPassword(String(b.current_password ?? ''), u.password_hash))
                fail(401, 'Sandi saat ini tidak sesuai.');
            const password = assertPassword(b.password, u.username, String(b.current_password ?? ''));
            if (u.totp_cipher)
                await checkTotp(u, String(b.otp ?? ''));
            await db.batch([stmt('UPDATE members SET password_hash=?,must_change_password=0 WHERE id=?', await hashPassword(password), u.id), stmt('DELETE FROM sessions WHERE member_id=?', u.id), auditStmt(u, 'account.password', u.id)]);
            return loginResponse(u);
        }
        if (parts[0] === 'account' && parts[1] === 'sessions' && method === 'DELETE') {
            await run('DELETE FROM sessions WHERE member_id=?', u.id);
            await log(u, 'account.revoke_sessions', u.id);
            return jsonCookie({ ok: true }, '', 0);
        }
        if (parts[0] === 'mfa')
            return mfa(request, u, parts, method);
        if (parts[0] === 'reviews' && method === 'GET') {
            requireReviewer(u);
            const pendingForms = await all(`SELECT f.id,f.title,f.type,f.status,f.training_id,f.submitted_at,f.review_note,t.name AS training_name,m.name AS submitted_by_name FROM forms f JOIN trainings t ON t.id=f.training_id LEFT JOIN members m ON m.id=f.submitted_by WHERE f.status='pending' ORDER BY f.submitted_at ASC`);
            const pendingReports = await all(`SELECT q.training_id,q.status,q.note,q.requested_at,t.name AS training_name,m.name AS requested_by_name FROM report_qc q JOIN trainings t ON t.id=q.training_id LEFT JOIN members m ON m.id=q.requested_by WHERE q.status='pending' ORDER BY q.requested_at ASC`);
            return json({ forms: pendingForms, reports: pendingReports });
        }
        if (parts[0] === 'trainings') {
            if (parts.length === 1 && method === 'GET')
                return json(await trainingList(u, url));
            if (parts.length === 1 && method === 'POST') {
                requireEditor(u);
                const b = validateTraining(await body());
                const tid = id(), time = now();
                await db.batch([stmt('INSERT INTO trainings (id,name,program,status,start_date,end_date,location,facilitator,details_json,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', tid, b.name, b.program, b.status, b.start_date, b.end_date, b.location, b.facilitator, JSON.stringify(b.details), u.id, time, time), auditStmt(u, 'training.create', tid)]);
                return json({ id: tid }, 201);
            }
            if (parts[1] === 'filters' && method === 'GET')
                return json(await trainingFacets(u));
            if (parts[1] === 'options' && method === 'GET') {
                const access = accessClause(u);
                const where = access.sql ? `WHERE ${access.sql} AND t.archived=0` : 'WHERE t.archived=0';
                const options = await all(`SELECT t.id,t.name,t.program,t.start_date,t.banner ${TRAINING_FROM} ${where} ORDER BY t.start_date DESC,t.name COLLATE NOCASE LIMIT 5000`, ...access.params);
                return json({ trainings: options.map((t: any) => ({ ...t, banner: !!t.banner })) });
            }
            if (parts[1] === 'export' && method === 'GET')
                return trainingExport(u, url);
            if (parts[1] === 'import' && method === 'POST')
                return importTrainings(u, request);
            if (parts[1] === 'archive' && method === 'POST')
                return archiveTrainings(u, request);
            const tid = parts[1], t = await trainingAccess(u, tid);
            if (parts.length === 2 && method === 'GET') {
                const fs = await all('SELECT f.*,(SELECT COUNT(*) FROM responses r WHERE r.form_id=f.id AND r.expires_at>?) AS response_count FROM forms f WHERE f.training_id=? ORDER BY f.created_at', now(), tid);
                const creator = await one('SELECT name,username FROM members WHERE id=?', t.created_by);
                return json({ training: { ...t, banner: !!t.banner, archived: !!t.archived, creator_name: creator?.name ?? '', creator_username: creator?.username ?? '', details: JSON.parse(t.details_json), details_json: undefined }, forms: await Promise.all(fs.map((f: any) => formData(f))), member_ids: (await all('SELECT member_id FROM training_members WHERE training_id=?', tid)).map((r: any) => r.member_id) });
            }
            if (parts[2] === 'report' && method === 'GET')
                return json(await report(u, tid, url.searchParams.get('pre'), url.searchParams.get('post')));
            if (parts[2] === 'summary' && method === 'POST') {
                const b = await body().catch(() => ({}));
                await rate('summary:' + u.id, 5, 600);
                return json(await generateSummary(u, tid, url.searchParams.get('pre'), url.searchParams.get('post'), !!b.force));
            }
            if (parts[2] === 'qc' && parts[3] === 'submit' && method === 'POST') {
                requireEditor(u);
                const time = now();
                await run(`INSERT INTO report_qc (training_id,status,note,requested_by,requested_at,updated_at) VALUES (?,'pending','',?,?,?) ON CONFLICT(training_id) DO UPDATE SET status='pending',note='',requested_by=excluded.requested_by,requested_at=excluded.requested_at,reviewed_by=NULL,reviewed_at=NULL,updated_at=excluded.updated_at`, tid, u.id, time, time);
                await log(u, 'report.qc_submit', tid);
                return json({ ok: true });
            }
            if (parts[2] === 'qc' && parts.length === 3 && method === 'POST') {
                requireReviewer(u);
                const b = await body();
                const decision = z.enum(['approved', 'rejected']).parse(b.decision);
                const note = z.string().trim().max(1000).default('').parse(b.note ?? '');
                if (decision === 'rejected' && note.length < 5)
                    fail(400, 'Catatan penolakan QC minimal 5 karakter.');
                const qc = await one('SELECT status FROM report_qc WHERE training_id=?', tid);
                if (qc?.status !== 'pending')
                    fail(409, 'Laporan tidak sedang menunggu QC.');
                const time = now();
                await run('UPDATE report_qc SET status=?,note=?,reviewed_by=?,reviewed_at=?,updated_at=? WHERE training_id=?', decision, note, u.id, time, time, tid);
                await log(u, decision === 'approved' ? 'report.qc_approve' : 'report.qc_reject', tid, note.slice(0, 200));
                return json({ ok: true });
            }
            if (parts[2] === 'banner') {
                const media = t.banner ? JSON.parse(t.banner) as { key: string; mime: string; size: number } : null;
                if (method === 'GET') {
                    if (!media?.key)
                        fail(404, 'Gambar tidak ditemukan.');
                    const file = await env.BUCKET.get(media.key);
                    if (!file)
                        fail(404, 'Gambar tidak tersedia.');
                    return new Response(file.body, { headers: { 'Content-Type': media.mime, 'Content-Length': String(media.size), 'Content-Security-Policy': "default-src 'none'; sandbox" } });
                }
                if (method === 'PUT') {
                    requireEditor(u);
                    if (Number(request.headers.get('content-length') ?? 0) > 20 * 1024 * 1024)
                        fail(413, 'Ukuran gambar maksimal 20 MB.');
                    const b = await (await boundedMediaRequest(request)).formData();
                    const file = b.get('file');
                    if (!(file instanceof File) || file.size < 1 || file.size > 20 * 1024 * 1024)
                        fail(400, 'Pilih file gambar maksimal 20 MB.');
                    const bytes = new Uint8Array(await file.arrayBuffer());
                    const mime = detectMedia(bytes);
                    if (!mime || !mime.startsWith('image/'))
                        fail(415, 'Gunakan foto PNG, JPG, atau WebP.');
                    const mid = id(), key = 'banners/' + tid + '/' + mid;
                    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: mime } });
                    try {
                        await run('UPDATE trainings SET banner=?,updated_at=? WHERE id=?', JSON.stringify({ key, mime, size: file.size }), now(), tid);
                    }
                    catch (e) {
                        await env.BUCKET.delete(key);
                        throw e;
                    }
                    if (media?.key)
                        await env.BUCKET.delete(media.key);
                    await log(u, 'training.banner', tid);
                    return json({ ok: true });
                }
                if (method === 'DELETE') {
                    requireEditor(u);
                    requireRecent(u);
                    if (media?.key)
                        await env.BUCKET.delete(media.key);
                    await run('UPDATE trainings SET banner=NULL,updated_at=? WHERE id=?', now(), tid);
                    await log(u, 'training.banner.remove', tid);
                    return json({ ok: true });
                }
            }
            if (parts[2] === 'members' && method === 'PUT') {
                requireAdmin(u);
                requireRecent(u);
                const b = await body();
                const ids = [...new Set(z.array(z.string().uuid()).max(100).parse(b.member_ids))];
                for (const mid of ids)
                    if (!await one('SELECT 1 FROM members WHERE id=? AND active=1', mid))
                        fail(400, 'Anggota tidak tersedia.');
                await db.batch([stmt('DELETE FROM training_members WHERE training_id=?', tid), ...ids.map(mid => stmt('INSERT INTO training_members (training_id,member_id) VALUES (?,?)', tid, mid)), auditStmt(u, 'training.members', tid)]);
                return json({ ok: true });
            }
            if (parts[2] === 'forms' && method === 'POST') {
                requireEditor(u);
                const b = await body();
                let source: any;
                if (b.template_id) {
                    source = await one('SELECT * FROM templates WHERE id=?', b.template_id);
                    if (!source)
                        fail(404, 'Template tidak ditemukan.');
                    if (source.questions_json)
                        source = { ...source, questions: JSON.parse(source.questions_json) };
                }
                return json(await newForm(u, tid, b, source), 201);
            }
            if (parts.length === 2 && method === 'PUT') {
                requireEditor(u);
                const b = validateTraining(await body());
                if (typeof b.version !== 'number')
                    fail(400, 'Muat ulang halaman kegiatan sebelum menyimpan.');
                const r = await run('UPDATE trainings SET name=?,program=?,status=?,start_date=?,end_date=?,location=?,facilitator=?,details_json=?,version=version+1,updated_at=? WHERE id=? AND version=?', b.name, b.program, b.status, b.start_date, b.end_date, b.location, b.facilitator, JSON.stringify(b.details), now(), tid, b.version);
                if (!r.meta.changes)
                    fail(409, 'Kegiatan diubah anggota lain. Muat ulang.');
                await log(u, 'training.update', tid);
                return json({ ok: true, version: b.version + 1 });
            }
            if (parts.length === 2 && method === 'DELETE') {
                requireAdmin(u);
                requireRecent(u);
                const mediaRows = await all('SELECT m.key FROM media m JOIN forms f ON f.id=m.form_id WHERE f.training_id=?', tid);
                const keys: string[] = mediaRows.map((r: any) => r.key);
                if (t.banner)
                    keys.push((JSON.parse(t.banner) as { key: string }).key);
                await db.batch([stmt('DELETE FROM trainings WHERE id=?', tid), auditStmt(u, 'training.delete', tid)]);
                for (const key of keys)
                    await env.BUCKET.delete(key).catch(() => { });
                await purgeSummaryCache(tid);
                return json({ ok: true });
            }
        }
        if (parts[0] === 'forms') {
            if (parts.length === 1 && method === 'GET') {
                const rows = await all(`SELECT f.*,t.name AS training_name,(SELECT COUNT(*) FROM responses r WHERE r.form_id=f.id AND r.expires_at>?) AS response_count FROM forms f JOIN trainings t ON t.id=f.training_id WHERE ? IN ('admin','pimpinan') OR t.created_by=? OR EXISTS (SELECT 1 FROM training_members tm WHERE tm.training_id=t.id AND tm.member_id=?) ORDER BY f.updated_at DESC`, now(), u.role, u.id, u.id);
                return json({ forms: await Promise.all(rows.map((f: any) => formData(f))) });
            }
            const fid = parts[1], f = await formAccess(u, fid);
            if (parts.length === 2 && method === 'GET') {
                const data = await formData(f, u.role !== 'pimpinan');
                return json({ form: data });
            }
            if (parts.length === 2 && method === 'PUT') {
                requireEditor(u);
                if (u.role !== 'admin' && ['pending', 'published', 'closed'].includes(f.status))
                    fail(409, f.status === 'pending' ? 'Formulir sedang menunggu review. Tarik pengajuan sebelum mengubah.' : 'Formulir sudah terbit. Duplikat formulir untuk membuat versi baru.');
                const b = await body();
                let qs: Question[];
                try {
                    qs = cleanQuestions(b.questions);
                }
                catch (e) {
                    fail(400, e instanceof Error ? e.message : 'Pertanyaan tidak valid.');
                }
                const revision = z.number({ error: 'Muat ulang formulir sebelum menyimpan.' }).int().parse(b.revision);
                const pair = b.pair_question_id || null;
                if (pair && !qs!.some(q => q.id === pair && q.required && ['short_text', 'number'].includes(q.type)))
                    fail(400, 'Pertanyaan pencocokan wajib: teks singkat atau angka.');
                for (const q of qs!) {
                    if (q.mediaId && !await one('SELECT 1 FROM media WHERE id=? AND form_id=?', q.mediaId, fid))
                        fail(400, 'Media tidak tersedia dalam formulir ini.');
                }
                const structural = JSON.stringify(qs!) !== f.questions_json || pair !== f.pair_question_id;
                if (f.locked_at && structural)
                    fail(409, 'Formulir terkunci. Buat salinan untuk versi baru.');
                const title = z.string().trim().min(1).max(200).parse(b.title);
                const description = z.string().max(4000).parse(b.description ?? '');
                const expiry = b.expires_at ? new Date(z.string().datetime({ offset: true }).parse(b.expires_at)).toISOString() : null;
                const result = await run('UPDATE forms SET title=?,description=?,questions_json=?,pair_question_id=?,expires_at=?,revision=revision+1,updated_at=? WHERE id=? AND revision=? AND (?=0 OR locked_at IS NULL)', title, description, JSON.stringify(qs!), pair, expiry, now(), fid, revision, structural ? 1 : 0);
                if (!result.meta.changes)
                    fail(409, 'Formulir berubah atau menerima respons. Muat ulang.');
                await log(u, 'form.update', fid);
                return json({ ok: true });
            }
            if (parts[2] === 'duplicate' && method === 'POST') {
                requireEditor(u);
                return json(await newForm(u, f.training_id, { title: f.title + ' (salinan)', type: f.type }, { ...f, questions: JSON.parse(f.questions_json).map((q: Question) => ({ ...q, mediaId: undefined })) }), 201);
            }
            if (parts[2] === 'status' && method === 'POST') {
                const b = await body();
                const status = z.enum(['draft', 'published', 'closed']).parse(b.status);
                if (status === 'published') {
                    requireReviewer(u);
                    if (u.role !== 'admin' && f.status !== 'pending')
                        fail(409, 'Formulir harus diajukan untuk review sebelum diterbitkan.');
                    const qs = cleanQuestions(JSON.parse(f.questions_json));
                    if (!qs.some(q => !['section', 'pagebreak'].includes(q.type)))
                        fail(400, 'Tambahkan setidaknya satu pertanyaan.');
                    if (f.expires_at && f.expires_at <= now())
                        fail(400, 'Perbarui batas waktu sebelum membuka formulir.');
                    const time = now();
                    await run('UPDATE forms SET status=?,reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? WHERE id=?', 'published', u.id, time, '', time, fid);
                    await log(u, 'form.published', fid);
                    return json({ ok: true });
                }
                if (status === 'closed') {
                    if (!['admin', 'staf_hrp', 'pimpinan'].includes(u.role))
                        fail(403, 'Akun ini tidak dapat menutup formulir.');
                    if (u.must_change_password)
                        fail(403, 'Ganti sandi sementara.');
                    if (f.status !== 'published')
                        fail(409, 'Hanya formulir yang sedang terbit dapat ditutup.');
                    await run('UPDATE forms SET status=?,updated_at=? WHERE id=?', 'closed', now(), fid);
                    await log(u, 'form.closed', fid);
                    return json({ ok: true });
                }
                requireEditor(u);
                if (f.status !== 'pending')
                    fail(409, 'Hanya pengajuan yang menunggu review dapat ditarik.');
                await run('UPDATE forms SET status=?,submitted_by=NULL,submitted_at=NULL,reviewed_by=NULL,reviewed_at=NULL,review_note=?,updated_at=? WHERE id=?', 'draft', '', now(), fid);
                await log(u, 'form.submit_withdraw', fid);
                return json({ ok: true });
            }
            if (parts[2] === 'submit-review' && method === 'POST') {
                requireEditor(u);
                if (!['draft', 'rejected', 'closed'].includes(f.status))
                    fail(409, 'Formulir ini tidak dapat diajukan untuk review.');
                const qs = cleanQuestions(JSON.parse(f.questions_json));
                if (!qs.some(q => !['section', 'pagebreak'].includes(q.type)))
                    fail(400, 'Tambahkan setidaknya satu pertanyaan.');
                if (f.expires_at && f.expires_at <= now())
                    fail(400, 'Perbarui batas waktu sebelum mengajukan review.');
                const time = now();
                await run('UPDATE forms SET status=?,submitted_by=?,submitted_at=?,reviewed_by=NULL,reviewed_at=NULL,review_note=?,updated_at=? WHERE id=?', 'pending', u.id, time, '', time, fid);
                await log(u, 'form.submit_review', fid);
                return json({ ok: true });
            }
            if (parts[2] === 'review' && method === 'POST') {
                requireReviewer(u);
                const b = await body();
                const decision = z.enum(['approved', 'rejected']).parse(b.decision);
                const note = z.string().trim().max(1000).default('').parse(b.note ?? '');
                if (f.status !== 'pending')
                    fail(409, 'Formulir tidak sedang menunggu review.');
                if (decision === 'rejected' && note.length < 5)
                    fail(400, 'Catatan penolakan minimal 5 karakter.');
                if (decision === 'approved') {
                    const qs = cleanQuestions(JSON.parse(f.questions_json));
                    if (!qs.some(q => !['section', 'pagebreak'].includes(q.type)))
                        fail(400, 'Tambahkan setidaknya satu pertanyaan.');
                    if (f.expires_at && f.expires_at <= now())
                        fail(400, 'Perbarui batas waktu sebelum menerbitkan formulir.');
                }
                const time = now(), status = decision === 'approved' ? 'published' : 'rejected';
                await run('UPDATE forms SET status=?,reviewed_by=?,reviewed_at=?,review_note=?,updated_at=? WHERE id=?', status, u.id, time, note, time, fid);
                await log(u, decision === 'approved' ? 'form.approve' : 'form.reject', fid, note.slice(0, 300));
                return json({ ok: true });
            }
            if (parts[2] === 'rotate-link' && method === 'POST') {
                requireEditor(u);
                const token = randomToken();
                await db.batch([stmt('UPDATE forms SET share_hash=?,share_cipher=?,updated_at=? WHERE id=?', await sha256(token), await encrypt(env.DATA_KEY, token, 'share:' + fid), now(), fid), auditStmt(u, 'form.rotate_link', fid)]);
                return json({ share_code: token });
            }
            if (parts[2] === 'template' && method === 'POST') {
                requireEditor(u);
                const b = await body();
                const title = z.string().trim().min(1).max(200).parse(b.title);
                const tid = id();
                const qs = JSON.parse(f.questions_json).map((q: Question) => ({ ...q, mediaId: undefined }));
                await db.batch([stmt('INSERT INTO templates (id,title,type,description,questions_json,created_by,created_at) VALUES (?,?,?,?,?,?,?)', tid, title, f.type, f.description, JSON.stringify(qs), u.id, now()), auditStmt(u, 'template.create', tid)]);
                return json({ id: tid }, 201);
            }
            if (parts[2] === 'responses') {
                requireDataAccess(u);
                if (method === 'GET') {
                    const rows = await rawResponses(f);
                    await log(u, 'responses.read', fid);
                    return json({ responses: rows, questions: JSON.parse(f.questions_json), limit: 5000 });
                }
                const rid = parts[3];
                const response = await one('SELECT * FROM responses WHERE id=? AND form_id=?', rid, fid);
                if (!response)
                    fail(404, 'Respons tidak ditemukan.');
                if (method === 'DELETE') {
                    requireAdmin(u);
                    requireRecent(u);
                    await db.batch([stmt('DELETE FROM responses WHERE id=? AND form_id=?', rid, fid), auditStmt(u, 'response.delete', rid)]);
                    await purgeSummaryCache(f.training_id);
                    return json({ ok: true });
                }
                if (method === 'PUT') {
                    if (u.must_change_password)
                        fail(403, 'Ganti sandi sementara.');
                    const b = await body();
                    const reason = z.string().trim().min(5).max(500).parse(b.reason);
                    await db.batch([stmt('UPDATE responses SET excluded=?,exclusion_reason=? WHERE id=? AND form_id=?', b.excluded ? 1 : 0, reason, rid, fid), auditStmt(u, b.excluded ? 'response.exclude' : 'response.restore', rid, 'Keputusan kualitas data disimpan')]);
                    await purgeSummaryCache(f.training_id);
                    return json({ ok: true });
                }
            }
            if (parts[2] === 'export' && method === 'POST') {
                if (!['admin', 'staf_hrp'].includes(u.role))
                    fail(403, 'Ekspor respons hanya untuk Staf HRP dan admin.');
                requireRecent(u);
                const rows = await rawResponses(f);
                const qs: Question[] = JSON.parse(f.questions_json).filter((q: Question) => !['section', 'pagebreak'].includes(q.type));
                await log(u, 'responses.export', fid);
                return new Response(csv([['ID Respons', 'Waktu Kirim', 'Skor', 'Skor Maksimal', 'Dikecualikan', ...qs.map(q => q.label)], ...rows.map((r: any) => [r.id, r.submitted_at, r.score, r.max_score, r.excluded, ...qs.map(q => Array.isArray(r.answers[q.id]) ? r.answers[q.id].map(cleanOther).join('; ') : cleanOther(r.answers[q.id]))])]), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="respons-hrp-insight.csv"' } });
            }
            if (parts[2] === 'media' && method === 'POST') {
                requireEditor(u);
                if (f.locked_at)
                    fail(409, 'Formulir terkunci. Duplikat untuk mengganti media.');
                const size = Number(request.headers.get('content-length') ?? 0);
                if (size > 20 * 1024 * 1024)
                    fail(413, 'Ukuran media maksimal 20 MB.');
                const limited = await boundedMediaRequest(request);
                const data = await limited.formData();
                const file = data.get('file');
                if (!(file instanceof File) || file.size < 1 || file.size > 20 * 1024 * 1024)
                    fail(400, 'Pilih file foto atau video maksimal 20 MB.');
                const bytes = new Uint8Array(await file.arrayBuffer());
                const mime = detectMedia(bytes);
                if (!mime)
                    fail(415, 'Gunakan foto PNG, JPG, WebP, atau video MP4/WebM.');
                const mid = id(), key = 'media/' + fid + '/' + mid;
                await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: mime } });
                try {
                    await run('INSERT INTO media (id,form_id,key,mime,size,created_at) VALUES (?,?,?,?,?,?)', mid, fid, key, mime, file.size, now());
                }
                catch (e) {
                    await env.BUCKET.delete(key);
                    throw e;
                }
                await log(u, 'media.upload', mid);
                return json({ id: mid, mime }, 201);
            }
            if (parts[2] === 'media' && method === 'GET')
                return mediaResponse(parts[3], fid);
            if (parts.length === 2 && method === 'DELETE') {
                requireAdmin(u);
                requireRecent(u);
                const mediaKeys: string[] = (await all('SELECT key FROM media WHERE form_id=?', fid)).map((r: any) => r.key);
                await db.batch([stmt('DELETE FROM forms WHERE id=?', fid), auditStmt(u, 'form.delete', fid)]);
                for (const key of mediaKeys)
                    await env.BUCKET.delete(key).catch(() => { });
                await purgeSummaryCache(f.training_id);
                return json({ ok: true });
            }
        }
        if (parts[0] === 'templates') {
            if (method === 'GET') {
                const custom = await all('SELECT * FROM templates ORDER BY created_at DESC');
                const collection = custom.map((t: any) => ({ ...t, questions: JSON.parse(t.questions_json), questions_json: undefined, builtin: false }));
                return json({ templates: collection.map((t: any) => u.role === 'pimpinan' ? { ...t, questions: publicQuestions(t.questions) } : t) });
            }
            if (method === 'POST' && parts.length === 1) {
                requireEditor(u);
                const b = await body();
                const title = z.string().trim().min(1).max(200).parse(b.title);
                const type = z.enum(FORM_TYPES.map(x => x[0]) as [
                    string,
                    ...string[]
                ]).parse(b.type);
                const description = z.string().max(500).parse(b.description ?? '');
                const questions = cleanQuestions(b.questions ?? []).map((q: Question) => ({ ...q, mediaId: undefined }));
                const tid = id();
                await db.batch([stmt('INSERT INTO templates (id,title,type,description,questions_json,created_by,created_at) VALUES (?,?,?,?,?,?,?)', tid, title, type, description, JSON.stringify(questions), u.id, now()), auditStmt(u, 'template.create', tid)]);
                return json({ id: tid }, 201);
            }
            if (parts.length === 2 && parts[1] && method === 'PUT') {
                requireEditor(u);
                const t = await one('SELECT * FROM templates WHERE id=?', parts[1]);
                if (!t)
                    fail(404, 'Template tidak ditemukan.');
                if (u.role !== 'admin' && t.created_by !== u.id)
                    fail(403, 'Hanya admin atau pembuat template yang dapat mengubahnya.');
                const b = await body();
                const title = z.string().trim().min(1).max(200).parse(b.title);
                const type = z.enum(FORM_TYPES.map(x => x[0]) as [
                    string,
                    ...string[]
                ]).parse(b.type);
                const description = z.string().max(500).parse(b.description ?? '');
                const questions = cleanQuestions(b.questions ?? []);
                await db.batch([stmt('UPDATE templates SET title=?,type=?,description=?,questions_json=?,version=version+1 WHERE id=?', title, type, description, JSON.stringify(questions), parts[1]), auditStmt(u, 'template.update', parts[1])]);
                return json({ ok: true });
            }
            if (method === 'DELETE' && parts[1]) {
                requireEditor(u);
                const t = await one('SELECT created_by FROM templates WHERE id=?', parts[1]);
                if (!t)
                    fail(404, 'Template tidak ditemukan.');
                if (u.role !== 'admin' && t.created_by !== u.id)
                    fail(403, 'Hanya admin atau pembuat template yang dapat menghapusnya.');
                await db.batch([stmt('DELETE FROM templates WHERE id=?', parts[1]), auditStmt(u, 'template.delete', parts[1])]);
                return json({ ok: true });
            }
        }
        if (parts[0] === 'members') {
            requireAdmin(u);
            if (method === 'GET')
                return json({ members: (await all('SELECT * FROM members ORDER BY created_at')).map(safeMember) });
            requireRecent(u);
            const b = await body();
            if (method === 'POST') {
                const c = credentials.parse(b);
                assertPassword(c.password, c.username);
                const name = z.string().trim().min(1).max(100).parse(b.name);
                const role = z.enum(ROLES).parse(b.role);
                const mid = id();
                if (await one('SELECT 1 FROM members WHERE username=?', c.username))
                    fail(409, 'Username sudah digunakan.');
                await db.batch([stmt('INSERT INTO members (id,username,password_hash,name,role,must_change_password,created_at) VALUES (?,?,?,?,?,1,?)', mid, c.username, await hashPassword(c.password), name, role, now()), auditStmt(u, 'member.create', mid)]);
                return json({ id: mid }, 201);
            }
            const mid = parts[1];
            const target = await one('SELECT * FROM members WHERE id=?', mid);
            if (!target)
                fail(404, 'Akun tidak ditemukan.');
            const ws = await one('SELECT * FROM workspace WHERE id=?', 'hrportal');
            if (mid === ws.owner_id)
                fail(403, 'Akun pemilik tidak dapat diubah atau dinonaktifkan.');
            if (mid === u.id)
                fail(403, 'Ubah akun Anda sendiri melalui Pengaturan akun.');
            if (parts[2] === 'password' && method === 'PUT') {
                const newPassword = assertPassword(b.password, target.username);
                await db.batch([stmt('UPDATE members SET password_hash=?,must_change_password=1 WHERE id=?', await hashPassword(newPassword), mid), stmt('DELETE FROM sessions WHERE member_id=?', mid), auditStmt(u, 'member.reset_password', mid)]);
                return json({ ok: true });
            }
            if (method === 'PUT') {
                const role = z.enum(ROLES).parse(b.role);
                const active = z.boolean().parse(b.active);
                if (target.role === 'admin' && (role !== 'admin' || !active) && !await one("SELECT 1 FROM members WHERE role='admin' AND active=1 AND id<>?", mid))
                    fail(409, 'Harus ada setidaknya satu administrator aktif.');
                await db.batch([stmt('UPDATE members SET role=?,active=? WHERE id=?', role, active ? 1 : 0, mid), stmt('DELETE FROM sessions WHERE member_id=?', mid), auditStmt(u, 'member.update', mid)]);
                return json({ ok: true });
            }
        }
        if (parts[0] === 'requests' && method === 'GET' && parts.length === 1) {
            const u = await requireUser(request) as any; requireDataAccess(u);
            const rows = await all(`SELECT r.*, s.name AS assigned_staff_name, rb.name AS reviewed_by_name
        FROM requests r
        LEFT JOIN members s ON s.id=r.assigned_staff_id
        LEFT JOIN members rb ON rb.id=r.reviewed_by
        ORDER BY r.created_at DESC LIMIT 500`) as any[];
            const items = await all('SELECT request_id,kind,name,status,pair_key,link_url,link_sent_at,completed_at FROM service_items ORDER BY created_at ASC') as any[];
            const byReq = new Map<string, any[]>();
            for (const item of items) { const list = byReq.get(item.request_id) ?? []; list.push(item); byReq.set(item.request_id, list); }
            const filtered = rows.filter((row: any) => canManageRequests(u) || row.assigned_staff_id === u.id);
            return json({ requests: filtered.map((row: any) => ({ ...row, service_types: safeJson(row.service_types_json, []), items: byReq.get(row.id) ?? [], status_label: formatRequestStatusLabel(row.status) })), mine: u.id, can_manage: canManageRequests(u) });
        }
        if (parts[0] === 'requests' && parts[1] === 'staff' && method === 'GET') {
            const u = await requireUser(request) as any; requireDataAccess(u);
            if (!canManageRequests(u)) fail(403, 'Hanya HODE/Admin.');
            const staff = await all("SELECT id,name,username,role,active FROM members WHERE role='staf_hrp' AND active=1 ORDER BY name ASC");
            return json({ staff });
        }
        if (parts[0] === 'requests' && parts[1] === 'report' && method === 'GET') {
            const u = await requireUser(request) as any; requireDataAccess(u);
            if (!canManageRequests(u)) fail(403, 'Hanya HODE/Admin.');
            const rows = await all(`SELECT r.*, s.name AS assigned_staff_name FROM requests r LEFT JOIN members s ON s.id=r.assigned_staff_id ORDER BY r.created_at DESC LIMIT 1000`) as any[];
            return json({ requests: rows.map((r: any) => ({ ...r, service_types: safeJson(r.service_types_json, []), status_label: formatRequestStatusLabel(r.status) })) });
        }
        if (parts[0] === 'requests' && parts[1] === 'export' && method === 'GET') {
            const u = await requireUser(request) as any; requireDataAccess(u);
            if (!canManageRequests(u)) fail(403, 'Hanya HODE/Admin.');
            const rows = await all(`SELECT r.*, s.name AS assigned_staff_name FROM requests r LEFT JOIN members s ON s.id=r.assigned_staff_id ORDER BY r.created_at DESC LIMIT 5000`) as any[];
            const header = ['Kode','Status','Nama','Instansi','Email','WhatsApp','Kegiatan','Tanggal Diminta','Jenis Layanan','Staf','Dibuat','Selesai'];
            const bodyRows = rows.map((r: any) => [r.tracking_code,r.status,r.full_name,r.institution_name,r.email,r.whatsapp,r.requested_activity,r.preferred_date,((safeJson(r.service_types_json, []) as string[])).join('; '),r.assigned_staff_name ?? '',r.created_at,r.completed_at ?? '']);
            const format = (url.searchParams.get('format') ?? 'csv').toLowerCase();
            if (format === 'xlsx') {
                const XLSX = await import('xlsx');
                const ws = XLSX.utils.aoa_to_sheet([header, ...bodyRows]);
                const wb = XLSX.utils.book_new();
                XLSX.utils.book_append_sheet(wb, ws, 'Pengajuan');
                const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
                return secureResponse(new Response(out, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="pengajuan-hrp.xlsx"' } }), request.url);
            }
            const esc = (v: unknown) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
            const csvText = [header, ...bodyRows].map(row => row.map(esc).join(',')).join('\r\n');
            return secureResponse(new Response(csvText, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="pengajuan-hrp.csv"' } }), request.url);
        }
        if (parts[0] === 'requests' && parts[1] && parts[2] === 'file' && parts[3] && method === 'GET') {
            const u = await requireUser(request) as any; requireDataAccess(u);
            const row = await one('SELECT rf.*, r.assigned_staff_id FROM request_files rf JOIN requests r ON r.id=rf.request_id WHERE rf.id=? AND rf.request_id=?', parts[3], parts[1]) as any;
            if (!row) fail(404, 'Berkas tidak ditemukan.');
            if (!canManageRequests(u) && row.assigned_staff_id !== u.id) fail(403, 'Tidak punya akses ke berkas ini.');
            const object = await env.BUCKET.get(row.key);
            if (!object) fail(404, 'Berkas tidak ditemukan.');
            return secureResponse(new Response(object.body, { headers: { 'Content-Type': (row as any).mime || 'application/octet-stream', 'Content-Disposition': `inline; filename="${String((row as any).filename).replace(/"/g, '')}"` } }), request.url);
        }
        if (parts[0] === 'requests' && parts[1] && parts.length === 2 && method === 'GET') {
            const u = await requireUser(request) as any; requireDataAccess(u);
            const row = await requestRow(parts[1]);
            if (!row) fail(404, 'Pengajuan tidak ditemukan.');
            const reqRow = row as any;
            if (!canManageRequests(u) && reqRow.assigned_staff_id !== u.id) fail(403, 'Tidak punya akses ke pengajuan ini.');
            return json({ request: { ...reqRow, status_label: formatRequestStatusLabel(reqRow.status) }, can_manage: canManageRequests(u), mine: u.id });
        }
        if (parts[0] === 'requests' && parts[1] && parts[2] === 'review' && method === 'POST') {
            const u = await requireUser(request) as any; requireDataAccess(u); if (!canManageRequests(u)) fail(403, 'Hanya HODE/Admin yang dapat meninjau pengajuan.');
            const b = requestStatusUpdateSchema.parse(await body()); await transitionRequest(u, parts[1], 'DITINJAU', b.note); return json({ ok: true, request: await requestRow(parts[1]) });
        }
        if (parts[0] === 'requests' && parts[1] && parts[2] === 'accept' && method === 'POST') {
            const u = await requireUser(request) as any; requireDataAccess(u); if (!canManageRequests(u)) fail(403, 'Hanya HODE/Admin yang dapat menerima pengajuan.');
            const b = requestStatusUpdateSchema.parse(await body()); await transitionRequest(u, parts[1], 'DITERIMA', b.note); return json({ ok: true, request: await requestRow(parts[1]) });
        }
        if (parts[0] === 'requests' && parts[1] && parts[2] === 'reject' && method === 'POST') {
            const u = await requireUser(request) as any; requireDataAccess(u); if (!canManageRequests(u)) fail(403, 'Hanya HODE/Admin yang dapat menolak pengajuan.');
            const b = requestRejectSchema.parse(await body()); await transitionRequest(u, parts[1], 'DITOLAK', b.reason); return json({ ok: true, request: await requestRow(parts[1]) });
        }
        if (parts[0] === 'requests' && parts[1] && parts[2] === 'assign' && method === 'POST') {
            const u = await requireUser(request) as any; requireDataAccess(u); if (!canManageRequests(u)) fail(403, 'Hanya HODE/Admin yang dapat menugaskan staf.');
            const b = requestAssignSchema.parse(await body());
            const row = await one('SELECT * FROM requests WHERE id=?', parts[1]) as any; if (!row) fail(404, 'Pengajuan tidak ditemukan.');
            if (!['DITERIMA','DITUGASKAN'].includes(row.status)) fail(409, 'Pengajuan harus diterima sebelum ditugaskan.');
            const staff = await one("SELECT id,name FROM members WHERE id=? AND role='staf_hrp' AND active=1", b.staff_id) as any; if (!staff) fail(400, 'Staf tidak valid.');
            const time = now();
            await db.batch([
                stmt('UPDATE requests SET assigned_staff_id=?,assigned_by=?,assigned_at=?,status=?,updated_at=? WHERE id=?', staff.id, u.id, time, 'DITUGASKAN', time, parts[1]),
                stmt('INSERT INTO request_events (id,request_id,actor_id,actor_name,from_status,to_status,note,created_at) VALUES (?,?,?,?,?,?,?,?)', id(), parts[1], u.id, u.name, row.status, 'DITUGASKAN', b.note || `Ditugaskan ke ${staff.name}`, time),
                auditStmt(u, 'request.assign', parts[1], staff.id),
            ]);
            await logRequestNotification(parts[1], 'assignment', row.email || row.whatsapp || row.full_name, 'Pengajuan ditugaskan', `Pengajuan ${row.tracking_code} ditugaskan ke ${staff.name}.`, 'logged', b.note || '');
            return json({ ok: true, request: await requestRow(parts[1]) });
        }
        if (parts[0] === 'requests' && parts[1] && parts[2] === 'items' && parts[3] && method === 'POST') {
            const u = await requireUser(request) as any; requireDataAccess(u);
            const row = await one('SELECT * FROM requests WHERE id=?', parts[1]) as any; if (!row) fail(404, 'Pengajuan tidak ditemukan.');
            if (!canManageRequests(u) && row.assigned_staff_id !== u.id) fail(403, 'Tidak punya akses ke pengajuan ini.');
            const item = await one('SELECT * FROM service_items WHERE id=? AND request_id=?', parts[3], parts[1]) as any; if (!item) fail(404, 'Item layanan tidak ditemukan.');
            const payload = await body();
            const action = String(payload?.action ?? '');
            const time = now();
            if (action === 'send_link') {
                const linkUrl = String(payload?.link_url ?? '').trim();
                if (linkUrl && !/^https?:\/\//i.test(linkUrl)) fail(400, 'Tautan harus http/https.');
                await db.batch([
                    stmt('UPDATE service_items SET status=?,link_url=?,link_sent_at=?,updated_at=? WHERE id=?', 'SENT', linkUrl, time, time, item.id),
                    stmt("UPDATE requests SET status='DIPROSES',updated_at=? WHERE id=? AND status IN ('DITUGASKAN','DIPROSES')", time, parts[1]),
                    auditStmt(u, 'request.item.sent', item.id, item.name),
                ]);
                await logRequestNotification(parts[1], 'link', row.email || row.whatsapp || row.full_name, 'Tautan layanan dikirim', `Tautan ${item.name} untuk ${row.tracking_code}: ${linkUrl || '(tanpa tautan tercatat)'}`, 'logged', linkUrl);
                return json({ ok: true, request: await requestRow(parts[1]) });
            }
            if (action === 'complete') {
                if (item.kind === 'post_test' && item.pair_key) {
                    const pre = await one("SELECT status FROM service_items WHERE request_id=? AND pair_key=? AND kind='pre_test'", parts[1], item.pair_key) as any;
                    if (pre && pre.status !== 'DONE') fail(409, 'Pre-test harus selesai sebelum post-test ditandai selesai.');
                }
                await db.batch([
                    stmt('UPDATE service_items SET status=?,completed_at=?,updated_at=? WHERE id=?', 'DONE', time, time, item.id),
                    stmt("UPDATE requests SET status='DIPROSES',updated_at=? WHERE id=? AND status IN ('DITUGASKAN','DIPROSES')", time, parts[1]),
                    auditStmt(u, 'request.item.done', item.id, item.name),
                ]);
                const remaining = await one("SELECT COUNT(*) AS n FROM service_items WHERE request_id=? AND status!='DONE'", parts[1]) as any;
                if (Number(remaining?.n ?? 0) === 0) await transitionRequest(u, parts[1], 'SELESAI', 'Semua item layanan selesai.');
                return json({ ok: true, request: await requestRow(parts[1]) });
            }
            fail(400, 'Aksi item tidak valid.');
        }
        if (parts[0] === 'inbox' && method === 'GET') {
            requireEditor(u);
            const [requests, feedback] = await Promise.all([
                all('SELECT r.*, m.name AS handled_by_name FROM activity_requests r LEFT JOIN members m ON m.id=r.handled_by ORDER BY r.created_at DESC LIMIT 300'),
                all('SELECT f.*, m.name AS handled_by_name FROM public_feedback f LEFT JOIN members m ON m.id=f.handled_by ORDER BY f.created_at DESC LIMIT 300'),
            ]);
            return json({ requests, feedback });
        }
        if (parts[0] === 'inbox' && (method === 'PUT' || method === 'DELETE')) {
            requireEditor(u);
            const table = parts[1] === 'request' ? 'activity_requests' : parts[1] === 'feedback' ? 'public_feedback' : null;
            if (!table)
                fail(404, 'Data tidak ditemukan.');
            if (!await one(`SELECT 1 FROM ${table} WHERE id=?`, parts[2]))
                fail(404, 'Data tidak ditemukan.');
            if (method === 'DELETE') {
                await db.batch([stmt(`DELETE FROM ${table} WHERE id=?`, parts[2]), auditStmt(u, parts[1] + '.delete', parts[2])]);
                return json({ ok: true });
            }
            const status = z.enum(['new', 'handled']).parse((await body()).status);
            await db.batch([stmt(`UPDATE ${table} SET status=?,handled_by=?,handled_at=? WHERE id=?`, status, status === 'handled' ? u.id : null, status === 'handled' ? now() : null, parts[2]), auditStmt(u, parts[1] + '.status', parts[2], status)]);
            return json({ ok: true });
        }
        if (parts[0] === 'audit' && method === 'GET') {
            requireAdmin(u);
            return json({ events: await all('SELECT * FROM audit ORDER BY created_at DESC LIMIT 200') });
        }
        if (parts[0] === 'help') {
            const helpCategories = ['bug', 'saran'] as const;
            const helpStatuses = ['baru', 'diproses', 'selesai', 'ditolak'] as const;
            const helpLabel = (c: string) => c === 'bug' ? 'Laporan error/bug' : 'Saran pengembangan';
            if (parts[1] === 'media' && method === 'GET') {
                const m = await one('SELECT * FROM help WHERE id=?', parts[2]);
                const media = m?.media_json ? JSON.parse(m.media_json) as { key: string; mime: string; size: number }[] : [];
                const index = Number(parts[3] ?? 0);
                const item = Number.isInteger(index) && index >= 0 && index < media.length ? media[index] : undefined;
                if (!item || !item.key)
                    fail(404, 'Gambar tidak ditemukan.');
                if (u.role !== 'admin' && m.author_id !== u.id)
                    fail(403, 'Anda tidak bisa mengakses gambar ini.');
                const file = await env.BUCKET.get(item.key);
                if (!file)
                    fail(404, 'Gambar tidak tersedia.');
                return new Response(file.body, { headers: { 'Content-Type': item.mime, 'Content-Length': String(item.size), 'Content-Security-Policy': "default-src 'none'; sandbox" } });
            }
            if (parts[1] === 'messages') {
                if (method === 'GET') {
                    requireAdmin(u);
                    const rows = await all('SELECT * FROM help ORDER BY created_at DESC LIMIT 200');
                    return json({ reports: rows.map((r: any) => ({ ...r, media_count: r.media_json ? (JSON.parse(r.media_json) as { key: string }[]).length : 0 })) });
                }
                const mid = parts[2];
                const target = await one('SELECT * FROM help WHERE id=?', mid);
                if (!target)
                    fail(404, 'Laporan tidak ditemukan.');
                if (method === 'POST' && parts[3] === 'status') {
                    requireAdmin(u);
                    const status = z.enum(helpStatuses).parse((await body()).status);
                    await db.batch([stmt('UPDATE help SET status=?,updated_at=? WHERE id=?', status, now(), mid), auditStmt(u, 'help.status', mid, status)]);
                    return json({ ok: true });
                }
                if (method === 'DELETE') {
                    requireAdmin(u);
                    requireRecent(u);
                    const media = target.media_json ? JSON.parse(target.media_json) as { key: string }[] : [];
                    await db.batch([stmt('DELETE FROM help WHERE id=?', mid), auditStmt(u, 'help.delete', mid, helpLabel(target.category))]);
                    for (const item of media)
                        await env.BUCKET.delete(item.key).catch(() => { });
                    return json({ ok: true });
                }
            }
            if (parts.length === 1 && method === 'GET') {
                const time = Math.floor(Date.now() / 1000), bucket = Math.floor(time / 86400);
                const k = await keyedHash(env.DATA_KEY, 'rate:help:' + u.id + ':' + bucket);
                const row = await one('SELECT count FROM rate_limits WHERE key=?', k);
                const rows = await all('SELECT * FROM help WHERE author_id=? ORDER BY created_at DESC LIMIT 50', u.id);
                return json({ reports: rows.map((r: any) => ({ id: r.id, category: r.category, message: r.message, media_count: r.media_json ? (JSON.parse(r.media_json) as { key: string }[]).length : 0, status: r.status, created_at: r.created_at, updated_at: r.updated_at })), remaining_today: Math.max(0, 10 - (row?.count ?? 0)) });
            }
            if (parts.length === 1 && method === 'POST') {
                await rate('help:' + u.id, 10, 86400);
                const b = await (await boundedMediaRequest(request, 27 * 1024 * 1024)).formData();
                const category = z.enum(helpCategories).parse(b.get('category'));
                const message = z.string().trim().min(20, 'Uraian minimal 20 karakter.').max(2000, 'Uraian maksimal 2.000 karakter.').parse(b.get('message'));
                const picked = b.getAll('file').filter(x => x instanceof File && x.size > 0) as File[];
                if (picked.length > 5)
                    fail(400, 'Maksimal 5 foto per kiriman.');
                const rid = id(), time = now();
                const media: { key: string; mime: string; size: number }[] = [];
                try {
                    for (const file of picked) {
                        if (file.size > 5 * 1024 * 1024)
                            fail(413, 'Ukuran gambar maksimal 5 MB.');
                        const bytes = new Uint8Array(await file.arrayBuffer());
                        const mime = detectMedia(bytes);
                        if (!mime || mime.startsWith('video/'))
                            fail(415, 'Gunakan foto PNG, JPG, atau WebP.');
                        const key = 'help/' + rid + '/' + crypto.randomUUID();
                        await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: mime } });
                        media.push({ key, mime, size: file.size });
                    }
                    await db.batch([stmt('INSERT INTO help (id,author_id,author_name,category,message,media_json,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', rid, u.id, u.name, category, message, media.length ? JSON.stringify(media) : null, 'baru', time, time), auditStmt(u, 'help.create', rid, helpLabel(category))]);
                }
                catch (e) {
                    for (const item of media)
                        await env.BUCKET.delete(item.key);
                    throw e;
                }
                await notifyTelegram(category, u.name, message);
                return json({ id: rid }, 201);
            }
        }
        if (parts[0] === 'settings') {
            requireAdmin(u);
            if (method === 'GET') {
                const ws = await one('SELECT * FROM workspace WHERE id=?', 'hrportal');
                const expired = await one('SELECT COUNT(*) AS count FROM responses WHERE expires_at<=?', now());
                return json({ settings: ws, expired_count: expired.count });
            }
            requireRecent(u);
            if (method === 'PUT') {
                const b = z.object({ name: z.string().trim().min(1).max(200), retention_days: z.number().int().min(30).max(3650), privacy_contact: z.string().max(200), privacy_notice: z.string().trim().min(30).max(3000), landing_request_url: z.string().trim().max(400).default('').refine(v => !v || isHttpUrl(v), 'Tautan ajuan harus diawali https:// atau http://.'), landing_feedback_url: z.string().trim().max(400).default('').refine(v => !v || isHttpUrl(v), 'Tautan masukan harus diawali https:// atau http://.') }).parse(await body());
                await db.batch([stmt('UPDATE workspace SET name=?,retention_days=?,privacy_contact=?,privacy_notice=?,landing_request_url=?,landing_feedback_url=? WHERE id=?', b.name, b.retention_days, b.privacy_contact, b.privacy_notice, b.landing_request_url, b.landing_feedback_url, 'hrportal'), auditStmt(u, 'privacy.update', 'hrportal')]);
                return json({ ok: true });
            }
            if (parts[1] === 'purge' && method === 'POST') {
                const result = await maintenance(u);
                return json({ deleted: result.responses, sessions: result.sessions, rate_limits: result.rate_limits, summary_caches: result.summary_caches });
            }
        }
        fail(404, 'Halaman tidak ditemukan.');
    }
    function validateTraining(raw: unknown) { const b = trainingInput.parse(raw); for (const key of ['duration', 'price', 'participant_count']) {
        const v = b.details[key];
        if (v !== undefined && v !== '') {
            const n = Number(v);
            if (!Number.isFinite(n) || n < 0 || n > 1e12 || (key !== 'price' && !Number.isInteger(n)))
                fail(400, 'Durasi dan jumlah peserta harus berupa bilangan bulat positif.');
            b.details[key] = n;
        }
    } for (const key of ['start_date', 'end_date'] as const)
        if (b[key] && !/^\d{4}-\d{2}-\d{2}$/.test(b[key]))
            fail(400, 'Tanggal tidak valid.'); if (b.start_date && b.end_date && b.end_date < b.start_date)
        fail(400, 'Tanggal selesai tidak boleh mendahului tanggal mulai.'); for (const [k, v] of Object.entries(b.details))
        if (k.endsWith('_link') || k.endsWith('_url')) {
            if (v) {
                try {
                    const url = new URL(String(v));
                    if (!['https:', 'http:'].includes(url.protocol))
                        throw new Error();
                }
                catch {
                    fail(400, 'Tautan harus menggunakan https:// atau http://.');
                }
            }
        } return b; }
    function jsonCookie(data: unknown, token: string, maxAge = 28800) { const response = json(data); response.headers.set('Set-Cookie', `__Host-hrportal_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`); return response; }
    async function loginResponse(u: any) { const token = randomToken(), time = Date.now(); await run('INSERT INTO sessions (hash,member_id,created_at,expires_at,last_seen,reauth_at) VALUES (?,?,?,?,?,?)', await sha256(token), u.id, time, time + 8 * 3600000, time, time); await run('DELETE FROM sessions WHERE member_id=? AND hash NOT IN (SELECT hash FROM sessions WHERE member_id=? ORDER BY created_at DESC LIMIT 10)', u.id, u.id); return jsonCookie({ ok: true }, token); }
    async function mediaResponse(mid: string, fid: string) { const m = await one('SELECT * FROM media WHERE id=? AND form_id=?', mid, fid); if (!m)
        fail(404, 'Media tidak ditemukan.'); const file = await env.BUCKET.get(m.key); if (!file)
        fail(404, 'Media tidak tersedia.'); return new Response(file.body, { headers: { 'Content-Type': m.mime, 'Content-Length': String(m.size), 'Content-Security-Policy': "default-src 'none'; sandbox" } }); }
    async function checkTotp(u: any, otp: string) { const { totpCounter } = await import('./totp'); const secret = await decrypt<string>(env.DATA_KEY, u.totp_cipher, 'totp:' + u.id); const counter = await totpCounter(secret, otp); if (counter === null || counter <= u.totp_last_counter)
        fail(401, 'Kode autentikator tidak valid atau sudah digunakan.'); const r = await run('UPDATE members SET totp_last_counter=? WHERE id=? AND totp_last_counter<?', counter, u.id, counter); if (!r.meta.changes)
        fail(401, 'Kode autentikator sudah digunakan.'); }
    async function mfa(request: Request, u: any, parts: string[], method: string) { requireRecent(u); const { generateTotpSecret, totpCounter } = await import('./totp'); if (parts[1] === 'begin' && method === 'POST') {
        if (u.totp_cipher)
            fail(409, 'Autentikator sudah aktif.');
        const secret = generateTotpSecret();
        return json({ secret });
    } if (parts[1] === 'enable' && method === 'POST') {
        if (u.totp_cipher)
            fail(409, 'Autentikator sudah aktif.');
        const b = await readJson(request);
        const secret = z.string().regex(/^[A-Z2-7]{32}$/).parse(b.secret);
        const c = await totpCounter(secret, String(b.otp));
        if (c === null)
            fail(400, 'Kode autentikator tidak sesuai.');
        await db.batch([stmt('UPDATE members SET totp_cipher=?,totp_last_counter=? WHERE id=?', await encrypt(env.DATA_KEY, secret, 'totp:' + u.id), c, u.id), stmt('DELETE FROM sessions WHERE member_id=? AND hash<>?', u.id, u.hash), auditStmt(u, 'mfa.enable', u.id)]);
        return json({ ok: true });
    } if (parts[1] === 'disable' && method === 'POST') {
        const b = await readJson(request);
        if (!u.totp_cipher)
            fail(400, 'Autentikator belum aktif.');
        await checkTotp(u, String(b.otp));
        await db.batch([stmt('UPDATE members SET totp_cipher=NULL,totp_last_counter=0 WHERE id=?', u.id), stmt('DELETE FROM sessions WHERE member_id=? AND hash<>?', u.id, u.hash), auditStmt(u, 'mfa.disable', u.id)]);
        return json({ ok: true });
    } fail(404, 'Halaman tidak ditemukan.'); }
    const service = async (request: Request) => { try {
        return secureResponse(await handle(request), request.url);
    }
    catch (error) {
        if (error instanceof HttpError) {
            if (error.status >= 500 || (error.status === 403 && !['GET', 'HEAD'].includes(request.method)))
                structured('warn', 'request.rejected', { status: error.status, method: request.method, path: new URL(request.url).pathname });
            return secureResponse(json({ error: error.message }, error.status), request.url);
        }
        if (error instanceof z.ZodError)
            return secureResponse(json({ error: error.issues[0]?.message ?? 'Data tidak valid.' }, 400), request.url);
        structuredLog('error', 'request.failed', { method: request.method, path: new URL(request.url).pathname, error: error instanceof Error ? error.name : 'Unknown', detail: error instanceof Error ? error.message : String(error) });
        return secureResponse(json({ error: 'Permintaan belum berhasil. Coba lagi.' }, 503), request.url);
    } };
    return Object.assign(service, { maintenance });
}
async function boundedMediaRequest(request: Request, max?: number) { const reader = request.body?.getReader(); if (!reader)
    fail(400, 'File belum dipilih.'); let length = 0; const chunks: Uint8Array[] = []; const limit = max ?? 21 * 1024 * 1024; while (true) {
    const r = await reader.read();
    if (r.done)
        break;
    length += r.value.length;
    if (length > limit) {
        await reader.cancel();
        fail(413, 'Ukuran unggahan terlalu besar.');
    }
    chunks.push(r.value);
} const bytes = new Uint8Array(length); let offset = 0; for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
} return new Request(request.url, { method: 'POST', headers: { 'Content-Type': request.headers.get('content-type') ?? '' }, body: bytes }); }
export function detectMedia(bytes: Uint8Array) { if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return 'image/png'; if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'image/jpeg'; const s = new TextDecoder().decode(bytes.slice(0, 16)); if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP')
    return 'image/webp'; if (s.slice(4, 8) === 'ftyp')
    return 'video/mp4'; if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3)
    return 'video/webm'; return null; }
