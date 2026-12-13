import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { buildSync } from 'esbuild';
import { migrateLocal } from './local-setup.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
process.env.WRANGLER_SEND_METRICS = 'false';
process.env.WRANGLER_LOG_PATH = '.wrangler/logs';

buildSync({ entryPoints: ['lib/security.ts', 'lib/domain.ts'], bundle: true, platform: 'node', format: 'esm', outdir: '.test-build', logLevel: 'silent' });
const sec = await import('../.test-build/security.js');
const dom = await import('../.test-build/domain.js');
const { encrypt, keyedHash, sha256, randomToken } = sec;
const { cleanQuestions, computeScore, normalize } = dom;

const varsText = await readFile('.dev.vars', 'utf8').catch(() => '');
const DATA_KEY = varsText.match(/^DATA_KEY=([a-f0-9]{64})\s*$/m)?.[1];
if (!DATA_KEY) throw new Error('DATA_KEY tidak ditemukan di .dev.vars.');

function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = mulberry(20261206);
const pick = (a) => a[Math.floor(rand() * a.length)];
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const DAY = 86400000;

const CRC_TABLE = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = (buf) => { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const pngChunk = (type, data) => { const len = Buffer.alloc(4), typeBuf = Buffer.from(type, 'ascii'), crc = Buffer.alloc(4); len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data]))); return Buffer.concat([len, typeBuf, data, crc]); };
function bannerPng(w, h, top, bottom) {
  const hex = (s) => [s.slice(1, 3), s.slice(3, 5), s.slice(5, 7)].map((x) => parseInt(x, 16));
  const t = hex(top), b = hex(bottom); const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const rows = []; for (let y = 0; y < h; y++) { const row = Buffer.alloc(1 + w * 3); const f = y / (h - 1); const r = Math.round(t[0] + (b[0] - t[0]) * f), g = Math.round(t[1] + (b[1] - t[1]) * f), bl = Math.round(t[2] + (b[2] - t[2]) * f); for (let x = 0; x < w; x++) { row[1 + x * 3] = r; row[2 + x * 3] = g; row[3 + x * 3] = bl; } rows.push(row); }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pngChunk('IHDR', ihdr), pngChunk('IDAT', deflateSync(Buffer.concat(rows))), pngChunk('IEND', Buffer.alloc(0))]);
}

console.log('Membuka database lokal D1...');
const proxy = await getPlatformProxy({ configPath: path.join(root, 'wrangler.local.json'), remoteBindings: false });
const db = proxy.env.DB; const bucket = proxy.env.BUCKET;
try {
  await migrateLocal(db, root);
  const workspace = await db.prepare('SELECT id,name,privacy_notice,privacy_contact,retention_days FROM workspace WHERE id=?').bind('hrportal').first();
  const existingMembers = (await db.prepare('SELECT id,username,name,role,active FROM members').all()).results;
  if (!workspace || !existingMembers.length) throw new Error('Workspace/akun belum ada. Jalankan npm run setup:local dulu.');
  const admin = existingMembers.find((m) => m.role === 'admin');
  if (!admin) throw new Error('Akun admin tidak ditemukan.');

  const trainingName = 'Uji Coba Ringkasan AI - Workshop Fasilitasi Digital';
  const old = (await db.prepare('SELECT id FROM trainings WHERE name=?').bind(trainingName).all()).results;
  if (old.length) {
    console.log('  Menghapus data uji coba sebelumnya...');
    for (const row of old) {
      const tids = [row.id];
      const formIds = (await db.prepare('SELECT id FROM forms WHERE training_id=?').bind(row.id).all()).results.map(r=>r.id);
      for (const fid of formIds) { await db.prepare('DELETE FROM responses WHERE form_id=?').bind(fid).run(); await db.prepare('DELETE FROM forms WHERE id=?').bind(fid).run(); }
      await db.prepare('DELETE FROM training_members WHERE training_id=?').bind(row.id).run();
      await db.prepare('DELETE FROM trainings WHERE id=?').bind(row.id).run();
      if (bucket) { const listed = await bucket.list({ prefix: 'banners/' + row.id + '/' }); for (const o of listed.objects) await bucket.delete(o.key); }
    }
  }

  const q = (id, type, label, extra = {}) => ({ id, type, label, help: '', required: true, options: [], scale: 5, allowOther: false, scored: false, multiCorrect: [], weight: 1, ...extra });
  const LIKERT = (id, label) => q(id, 'likert', label, { scale: 5 });

  const questions = cleanQuestions([
    q('peran', 'single_choice', 'Peran Anda dalam kegiatan ini', { options: ['Guru', 'Kepala Sekolah', 'Wakil Kurikulum', 'Staf/Tenaga Kependidikan'], allowOther: true }),
    q('jenjang', 'single_choice', 'Jenjang satuan pendidikan', { options: ['SD/MI', 'SMP/MTs', 'SMA/SMK/MA', 'Lainnya'] }),
    LIKERT('materi', 'Materi pelatihan disampaikan dengan jelas dan mudah dipahami'),
    LIKERT('praktik', 'Sesi praktik membantu saya memahami penerapan materi'),
    LIKERT('fasilitator', 'Fasilitator menguasai materi dan menjawab pertanyaan dengan baik'),
    LIKERT('relevansi', 'Materi pelatihan relevan dengan kebutuhan kerja saya'),
    q('bagian_bermanfaat', 'multiple_choice', 'Bagian kegiatan yang paling bermanfaat (boleh lebih dari satu)', { options: ['Pemaparan materi', 'Praktik langsung', 'Diskusi kelompok', 'Studi kasus', 'Sesi tanya jawab'] }),
    q('kendala', 'long_text', 'Apa kendala utama yang Anda alami selama kegiatan ini?'),
    q('rencana', 'long_text', 'Apa rencana tindak lanjut yang akan Anda lakukan setelah kegiatan ini?'),
    q('saran', 'long_text', 'Saran atau masukan Anda untuk perbaikan kegiatan berikutnya'),
  ]);

  const nowMs = Date.now();
  const tid = randomUUID();
  const start = new Date(nowMs - 10 * DAY).toISOString().slice(0,10);
  const end = new Date(nowMs - 9 * DAY).toISOString().slice(0,10);
  const created = new Date(nowMs - 20 * DAY).toISOString();
  const details = { version: 1, timezone: 'WIB', method: 'Hybrid', scheme: 'Sosial', duration: 480, category: 'Digitalisasi Pembelajaran', grade_level: 'Semua jenjang', organizer: 'HRP Astra', participant_count: 40, pic: 'Tim HRP', description: 'Kegiatan uji coba untuk melihat ringkasan otomatis laporan.' };
  const bannerKey = 'banners/' + tid + '/' + randomUUID();
  const bannerBytes = bannerPng(1280, 360, '#0e7490', '#22d3ee');
  if (bucket) await bucket.put(bannerKey, bannerBytes, { httpMetadata: { contentType: 'image/png' } });
  const bannerJson = JSON.stringify({ key: bannerKey, mime: 'image/png', size: bannerBytes.length });

  await db.prepare('INSERT INTO trainings (id,name,program,status,start_date,end_date,location,facilitator,details_json,created_by,created_at,updated_at,banner) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(tid, trainingName, 'TLC', 'Selesai', start, end, 'Daring - Zoom', 'Tim Fasilitator HRP', JSON.stringify(details), admin.id, created, created, bannerJson).run();
  for (const m of existingMembers) { if (m.role === 'staf_hrp') { try { await db.prepare('INSERT INTO training_members (training_id,member_id) VALUES (?,?)').bind(tid, m.id).run(); } catch {} } }

  const fid = randomUUID();
  const token = randomToken();
  const shareHash = await sha256(token);
  const shareCipher = await encrypt(DATA_KEY, token, 'share:' + fid);
  await db.prepare('INSERT INTO forms (id,training_id,title,type,description,questions_json,status,share_hash,share_cipher,expires_at,pair_question_id,version,revision,locked_at,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(fid, tid, 'Evaluasi Workshop Fasilitasi Digital', 'evaluasi', 'Formulir evaluasi kegiatan untuk uji coba ringkasan otomatis.', JSON.stringify(questions), 'published', shareHash, shareCipher, null, null, 1, 1, created, admin.id, created, created).run();

  const privacySnapshot = JSON.stringify({ name: workspace.name, privacy_notice: workspace.privacy_notice, privacy_contact: workspace.privacy_contact, retention_days: workspace.retention_days });

  const kendala = [
    'Koneksi internet tidak stabil saat sesi praktik sehingga saya sempat tertinggal langkah.',
    'Sinyal internet di sekolah saya lemah, terutama ketika harus membuka beberapa aplikasi sekaligus.',
    'Jaringan internet putus-putus saat breakout room, jadi kurang bisa mengikuti diskusi.',
    'Waktu praktik terlalu singkat, saya belum sempat mencoba semua langkah yang dicontohkan.',
    'Durasi sesi praktik kurang, terutama untuk peserta yang baru pertama kali mencoba alat digital.',
    'Kami butuh waktu tambahan untuk praktik mandiri agar lebih paham.',
    'Materi cukup padat sehingga sulit menyerap semuanya dalam satu hari.',
    'Materi banyak tetapi waktu penjelasan terasa cepat di bagian praktik.',
    'Beberapa istilah teknis masih sulit dipahami karena saya belum terbiasa dengan aplikasi digital.',
    'Saya masih bingung pada bagian pengaturan akun dan izin akses di aplikasi.',
    'Perangkat laptop di sekolah saya terbatas sehingga tidak semua peserta bisa praktik langsung.',
    'Ada kendala perangkat karena beberapa laptop tidak mendukung aplikasi yang digunakan.',
    'Tidak ada kendala berarti, kegiatan berjalan lancar dan mudah diikuti.',
    'Sejauh ini lancar, hanya perlu sedikit penyesuaian dengan kondisi kelas saya.',
  ];
  const rencana = [
    'Saya akan mencoba menerapkan satu materi digital pada pembelajaran minggu depan.',
    'Saya berencana membuat satu modul ajar dengan aktivitas digital untuk kelas saya.',
    'Saya akan mulai memakai kuis interaktif pada mata pelajaran yang saya ampu.',
    'Saya akan membagikan materi ini kepada rekan guru di sekolah melalui rapat internal.',
    'Saya ingin mendampingi guru lain di sekolah agar ikut mencoba praktik yang diajarkan.',
    'Saya akan menyusun rencana pembelajaran yang memuat langkah penggunaan media digital.',
    'Saya akan mencoba fitur kolaborasi daring untuk tugas kelompok siswa.',
    'Saya berencana membuat panduan singkat untuk siswa sebelum menggunakan aplikasi.',
    'Saya akan mengevaluasi hasil penerapan setelah dua minggu dan memperbaiki langkahnya.',
    'Saya akan menerapkan secara bertahap, mulai dari satu kelas dulu.',
    'Saya perlu berdiskusi dengan kepala sekolah untuk dukungan fasilitas sebelum menerapkan.',
    'Saya akan mencari waktu tambahan belajar mandiri agar lebih mahir sebelum praktik di kelas.',
  ];
  const saran = [
    'Perbanyak sesi praktik dan beri waktu lebih untuk mencoba langsung.',
    'Sebaiknya ada pendampingan lanjutan setelah pelatihan agar penerapan di sekolah lebih terarah.',
    'Mohon sediakan modul langkah demi langkah yang bisa dibaca ulang setelah kegiatan.',
    'Akan lebih baik jika ada contoh penerapan untuk jenjang sekolah yang berbeda-beda.',
    'Durasi kegiatan ditambah khusus untuk sesi praktik.',
    'Sediakan sesi konsultasi atau tindak lanjut daring setelah pelatihan.',
    'Materi sudah baik, tetapi perlu contoh yang lebih dekat dengan kondisi kelas nyata.',
    'Fasilitator sudah jelas, mohon tambahkan sesi tanya jawab lebih panjang.',
    'Berikan rekaman atau materi ringkas agar peserta bisa mengulang kembali.',
    'Kegiatan sudah bermanfaat, semoga ada pelatihan lanjutan dengan topik yang lebih mendalam.',
    'Perlu persiapan teknis lebih awal agar kendala jaringan bisa diminimalkan.',
    'Sebaiknya jumlah peserta dalam kelompok praktik dibuat lebih kecil.',
  ];

  const peran = ['Guru', 'Guru', 'Guru', 'Wakil Kurikulum', 'Kepala Sekolah', 'Staf/Tenaga Kependidikan'];
  const jenjang = ['SD/MI', 'SMP/MTs', 'SMA/SMK/MA', 'SMA/SMK/MA'];
  const manfaatOpts = ['Pemaparan materi', 'Praktik langsung', 'Diskusi kelompok', 'Studi kasus', 'Sesi tanya jawab'];

  let count = 0;
  for (let i = 0; i < 40; i++) {
    const answers = {};
    answers.peran = peran[i % peran.length];
    answers.jenjang = jenjang[i % jenjang.length];
    answers.materi = String(i < 2 ? 3 : i < 28 ? 4 : 5);
    answers.praktik = String(i < 4 ? 3 : i < 24 ? 4 : 5);
    answers.fasilitator = String(i < 1 ? 3 : i < 22 ? 4 : 5);
    answers.relevansi = String(i < 3 ? 3 : i < 26 ? 4 : 5);
    const manfaat = [];
    manfaat.push(manfaatOpts[i % manfaatOpts.length]);
    if (i % 2 === 0) manfaat.push('Praktik langsung');
    if (i % 3 === 0) manfaat.push('Sesi tanya jawab');
    answers.bagian_bermanfaat = [...new Set(manfaat)];
    answers.kendala = kendala[i % kendala.length];
    answers.rencana = rencana[i % rencana.length];
    answers.saran = saran[i % saran.length];

    const rid = randomUUID();
    const submitted = new Date(nowMs - (8 * DAY) + i * 20 * 60000).toISOString();
    const expires = new Date(new Date(submitted).getTime() + workspace.retention_days * DAY).toISOString();
    const pkey = await keyedHash(DATA_KEY, 'response:' + rid);
    const score = computeScore(questions, answers);
    const receipt = randomToken().slice(0, 16).toUpperCase();
    await db.prepare('INSERT INTO responses (id,form_id,participant_key,pairing_basis,answers_cipher,score,max_score,request_id,receipt,consent_at,privacy_snapshot,expires_at,excluded,submitted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,0,?)')
      .bind(rid, fid, pkey, 'none', await encrypt(DATA_KEY, answers, 'answers:' + rid), score.score, score.max_score, randomUUID(), receipt, submitted, privacySnapshot, expires, submitted).run();
    count++;
  }

  await db.prepare('INSERT INTO audit (id,actor_id,actor_name,action,target_id,detail,created_at) VALUES (?,?,?,?,?,?,?)')
    .bind(randomUUID(), admin.id, admin.name, 'seed.dummy_ai', tid, '1 kegiatan uji ringkasan AI', new Date().toISOString()).run();

  console.log('\nSelesai.');
  console.log('  Kegiatan : ' + trainingName);
  console.log('  Formulir : Evaluasi Workshop Fasilitasi Digital');
  console.log('  Respons  : ' + count + ' (ada jawaban isian bervariasi)');
  console.log('\nBuka http://localhost:5173 -> Laporan -> pilih kegiatan tersebut -> klik "Buat ringkasan AI".');
} finally {
  await proxy.dispose();
}
