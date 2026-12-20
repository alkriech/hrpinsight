# Publishing HRP Insight

> I could not deploy for you or test against a real hosting account. Path A is how the project was set up; Path B is the standard Cloudflare route based on what the build generates. Test both with a throwaway account/URL first.

## Before either path (do these)
1. **Rotate the Telegram bot token** that was in the old `.dev.vars` (BotFather → `/revoke`). Treat the old `DATA_KEY` the same way: do not reuse it for production.
2. Generate a fresh production key and keep a copy **somewhere other than the hosting account** (password manager):
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   Losing it makes every stored response permanently unreadable.
3. Decide the final public URL. `APP_ORIGIN` must match it exactly (scheme + host, no trailing slash), otherwise every login/save is rejected as cross-origin.
4. Run `npm ci && npm test` once on your machine. Pastikan semua test lulus (typecheck + security + hardening); jumlah test bisa berubah seiring bertambahnya regresi.

## Path A: the platform the project came from (Sites)
`.sites/hosting.json` already binds `DB` and `BUCKET`; the platform supplies the real database/bucket.
- Secrets: `APP_ORIGIN`, `DATA_KEY`, `SETUP_MODE=owner-private`; optionally `SETUP_CODE` (extra gate), `TELEGRAM_TOKEN`, `TELEGRAM_CHAT_ID`.
- Open the site as the owner, create the first admin. Afterwards set `SETUP_MODE=disabled`.
- README notes the access layer currently limits who can open the site. Participants must be able to open `/isi/*` and `/api/public/*` anonymously before you share form links.

## Path B: your own Cloudflare account
1. `npx wrangler login`
2. Create resources:
   `npx wrangler d1 create hrportal-d1` and `npx wrangler r2 bucket create hrportal-r2`
3. Put the real D1 id into `wrangler.local.json` (`database_id`); the build copies it into `dist/server/wrangler.json`. (Local dev ignores the value.)
4. Build and deploy (CMD-friendly): `npm run build:local` then `npx wrangler deploy`
   (wrangler follows `.wrangler/deploy/config.json` to `dist/server/wrangler.json`).
5. Create the schema, in order, against the remote DB:
   `npx wrangler d1 execute hrportal-d1 --remote --file=drizzle/0000_motionless_winter_soldier.sql`
   then `0001_busy_dark_phoenix.sql`, `0002_help_media_json.sql`, `0003_trainings_banner.sql`, `0004_cleanup_help_media.sql`, `0005_lively_paibok.sql`, `0006_cultured_wong.sql`, `0007_roles_review_qc.sql`, `0008_public_request_feedback.sql`, `0009_phase0_tracking_codes.sql`, `0010_phase2_blog.sql`, `0011_phase3_requests.sql`.
   Jangan lewati `0006`: migrasi itu menambah `trainings.archived` dan index yang dipakai daftar/arsip kegiatan. Tanpa itu, daftar dan arsip akan error. `0009` menambah kolom kode pelacakan pengajuan; `0010` menambah tabel blog, kategori, tag, dan media; `0011` menambah tabel alur pengajuan (`requests`, `request_files`, `request_events`, `service_items`, `request_notifications`). Untuk pemasangan baru, jalankan semua file `.sql` di `drizzle/` secara berurutan sesuai `drizzle/meta/_journal.json`.
6. Secrets (`npx wrangler secret put NAME`): `DATA_KEY`, `APP_ORIGIN`, `SETUP_MODE` = `code`, `SETUP_CODE` (16+ chars, random).
7. Visit the site, create the first admin with the setup code, **then** `npx wrangler secret put SETUP_MODE` = `disabled` and `npx wrangler secret delete SETUP_CODE`.
8. Put the site on your own domain via Workers custom domains/routes, and update `APP_ORIGIN` to match. Untuk domain perusahaan, gunakan subdomain khusus (mis. `insight.perusahaan.com`) dan set `APP_ORIGIN=https://insight.perusahaan.com` tanpa trailing slash.
9. Do **not** put Cloudflare Access in front of `/isi/*` and `/api/public/*`; participants have no accounts.
10. Gunakan plan **Workers Paid**, bukan Free. Login memakai scrypt (`N=16384, r=8, p=5`) yang melebihi batas CPU paket Free; jangan turunkan parameter scrypt demi Free.

## After going live
- Log in, replace the temporary password, enable the authenticator (Account settings) for every admin. There are no recovery codes, so store the secret safely.
- Create a Staf HRP account, a Pimpinan account, and a participant test form; submit the form for review, approve it as Pimpinan, submit a response from a phone on mobile data, export CSV as Staf HRP, and check the response appears in the report. Test the report QC submission and approval as well.
- Alur pengajuan layanan (Phase 3): buka `/ajukan`, kirim satu pengajuan uji dengan lampiran dan tanda tangan, simpan kode pelacakan serta tautan `/pengajuan/status/<token>`, lalu cek status publik tanpa login. Masuk sebagai Pimpinan/Admin di `/pengajuan`, tinjau → terima → tugaskan ke Staf HRP; sebagai Staf HRP, catat tautan item lalu tandai selesai (post-test hanya bisa selesai setelah pre-test). Cek riwayat status dan ekspor CSV/XLSX.
- **Notifikasi masih berupa catatan internal** di tabel `request_notifications` (status `logged`). Pengiriman email/WhatsApp nyata belum terhubung: siapkan kredensial penyedia (SMTP/API) dan petugas yang menindaklanjuti sebelum mengumumkan layanan ke publik. Jangan menganggap notifikasi terkirim hanya karena baris tercatat.

## Operasional otomatis
- **Pembersihan kedaluwarsa berjalan otomatis** lewat Cloudflare Cron Trigger setiap hari pukul **01.00 WIB** (`0 18 * * *` UTC). Cron ini menghapus respons kedaluwarsa, sesi kedaluwarsa, pembatas laju yang sudah lewat, cache ringkasan untuk kegiatan yang terkena pembersihan, dan cache ringkasan milik kegiatan yang sudah dihapus.
- Setelah `npx wrangler deploy`, buka **Workers & Pages → worker → Triggers → Cron Triggers** dan pastikan jadwal muncul. Cron hanya aktif di Cloudflare Workers (Path B); jika memakai Path A (Sites), jalankan **Privasi & Akses → Bersihkan respons kedaluwarsa** secara manual.
- Log server berbentuk JSON satu baris. Pantau dengan `npx wrangler tail`; event penting: `maintenance.completed`, `maintenance.failed`, `summary.provider_failed`, `request.failed`.
- Health check untuk uptime monitor: `GET https://domain-anda/api/health` → `{"ok":true,...}`. Endpoint ini tidak menampilkan konfigurasi atau data.

## Backup dan pemulihan
Backup bukan opsional: `DATA_KEY` yang hilang membuat seluruh respons tidak bisa dibaca, dan D1/R2 tidak punya undo.
1. **Simpan `DATA_KEY`** di password manager, terpisah dari akun Cloudflare. Jangan pernah mengganti `DATA_KEY` pada data yang sudah ada tanpa proses enkripsi ulang.
2. **Backup D1** harian/mingguan:
   `npx wrangler d1 export hrportal-d1 --remote --output=backup-d1-2026-01-01.sql`
   Simpan minimal 30 hari ke storage di luar Cloudflare.
3. **Backup R2** memakai S3 API (kredensial R2 → Manage API Tokens) dengan `rclone` atau `aws s3 sync`:
   `aws s3 sync s3://hrportal-r2 ./backup-r2 --endpoint-url https://<account-id>.r2.cloudflarestorage.com`
   Bucket berisi banner, media privat, dan cache ringkasan. Media privat tidak bisa dipulihkan tanpa objek R2.
4. **Uji restore** minimal sekali: buat D1 baru, jalankan file backup ke D1 baru, arahkan `database_id` sementara ke D1 baru, lalu cek login, laporan, dan satu form publik. Jangan menimpa database produksi saat uji.
5. **Arsipkan log audit** (`GET /api/audit` sebagai admin) bila diperlukan untuk investigasi. Log audit ikut tersimpan di backup D1.
6. Setelah restore, pastikan `APP_ORIGIN` dan `DATA_KEY` sama persis dengan saat backup dibuat.

## Dependensi dan CSP
- Runtime produksi memakai `next 16.5.1`, `react 19.3.1`, `vinext 1.4.8`, `zod 4.6.7`, `drizzle-orm 0.45.4`, `wrangler 4.172.1`, `@cloudflare/vite-plugin 1.72.1`, dan `xlsx 0.20.3` (tarball resmi SheetJS, bukan paket npm lama yang rentan).
- `vite` dipin ke `8.0.13` di branch ini karena binary native `rolldown@1.4.0` (yang dipakai `vite@8.4.2`) diblokir kebijakan Application Control di mesin build Windows pengembang. Advisory Vite yang tersisa hanya menyangkut **dev server** (`launch-editor`, `fs.deny` di Windows), bukan output Worker. Di CI/Linux atau mesin tanpa kebijakan itu, `vite` boleh dinaikkan ke `8.4.2`.
- `fflate` di-override ke `0.7.5` untuk menutup loop tak berujung saat membaca ZIP64 rusak (jalur OG-image).
- `npm audit` saat rilis: **0 critical, 1 high, 4 moderate**. High = Vite dev server (di atas). Moderate = rantai `esbuild` lama di `drizzle-kit` (alat dev, tidak ikut ke Worker). Tidak ada temuan critical/high pada runtime produksi.
- CSP ketat (`frame-ancestors 'none'`, `base-uri 'none'`, `frame-src`/`child-src 'none'`, `object-src 'none'`, `worker-src`/`manifest-src 'self'`) plus `upgrade-insecure-requests` hanya di HTTPS diterapkan di `lib/security.ts`; media tetap memakai sandbox CSP sendiri. Jika deployment memakai domain lain, pastikan `APP_ORIGIN` sama persis agar CSP `'self'` dan mutasi tetap valid.
