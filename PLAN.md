# Rencana Perbaikan & Revisi HRP Insight

Dokumen ini adalah rencana kerja berurutan. Setiap fase selesai diverifikasi dengan
lint/typecheck/build/test lalu di-commit terpisah.

## Temuan awal (eksplorasi repo)

- Stack: Next 16 + React 19 + Vinext/Vite + Cloudflare Workers (D1 `DB`, R2 `BUCKET`),
  Drizzle, Zod, Tailwind/Radix. API berupa satu catch-all `app/api/[...path]/route.ts`
  yang memanggil `createService(env)` di `lib/service.ts`.
- Form publik sudah **native** (`components/public-forms.tsx` → `POST /api/public/request`),
  bukan embed Google Form. Handler menyimpan ke `activity_requests`, memakai honeypot,
  rate-limit per IP, Zod, dan audit. Sukses saat ini berupa state React lokal, bukan redirect.
- Role existing: `admin`, `staf_hrp`, `pimpinan`. `Pengaju` adalah publik tanpa akun.
  RBAC sudah di server (`requireAdmin`, `requireEditor`, `requireReviewer`, `requireDataAccess`).
- `X-Robots-Tag: noindex,...` saat ini dipaksa global di `lib/security.ts`, dan metadata
  global `noindex` ada di `app/layout.tsx`. Perlu dibuat per-rute.
- Migrasi ada sampai `0008_public_request_feedback.sql`. DEPLOY.md perlu diselaraskan.
- Test: `node --test` pada `tests/security.test.mjs` + `tests/hardening.test.mjs`
  dengan SQLite in-memory dan R2 tiruan.

## Pemetaan peran (keputusan)

Role lama dipertahankan agar fitur existing tidak rusak. Nama baru yang diminta dipetakan:

| Nama baru | Nilai DB existing | Hak |
|---|---|---|
| ADMIN | `admin` | penuh |
| HODE | `pimpinan` | tinjau, terima/tolak, tugaskan staf |
| STAFF | `staf_hrp` | mengerjakan tugas, kirim link, tandai selesai |
| PENGAJU | tanpa akun | isi Form Request + lihat status lewat token |

Label ditampilkan sesuai nama baru; nilai DB tidak diubah.

## Fase 0 — Bug submit pengajuan

- Reproduksi lokal memakai build produksi + `wrangler dev`/preview, bukan dev server biasa.
- Telusuri form → API → D1 → state sukses; cek binding & migrasi lokal/remote.
- Perbaikan akar masalah (bukan menutup gejala): error tak tertangani, skema/DB,
  env/binding, dan render halaman sukses.
- Tambah: halaman sukses stabil + kode tracking, pesan error ramah + log server,
  error boundary form, test submit sukses & gagal.
- Commit: `fix(phase-0): ...`

## Fase 1 — Company Profile HRP di `/`

- `content/profile.ts` sebagai satu sumber konten statis (semua teks dari spesifikasi).
- `/` = Company Profile: hero, Tentang Yayasan, Apa itu HRP, Visi & Misi, Titik Berangkat,
  Dari Pertanyaan ke Bukti, 7 Area Solusi (accordion), Contoh Penerapan, Proses Riset,
  Model Kolaborasi, Mitra, Tim, Kontak & Footer.
- **Slot kosong** untuk "Sebaran Mitra" dan "Capaian & Dampak" (ditunda, tanpa anchor/nav/tabel).
- Navbar sticky responsif (hamburger), active state, menu: Profil, Layanan, Kolaborasi, Tim,
  Kontak, Blog (`/blog`), HRP Insight (`/insight`).
- Landing lama dipindahkan ke `/insight` (copy/route/form tetap sama). `/` dan `/blog`
  tidak lagi noindex; workspace & halaman tracking tetap noindex. Meta title/description/OG,
  favicon HRP, placeholder logo Hasnur Centre (TODO).
- Commit: `feat(phase-1): ...`

## Fase 2 — Blog

- Publik: `/blog` (kartu, pencarian, filter kategori/tag, pagination), `/blog/[slug]`
  (cover, metadata, isi Markdown aman, bagikan WA/salin link, terkait, SEO/OG),
  `/blog/rss.xml`, sitemap artikel.
- Admin di workspace (ADMIN/HODE/STAFF): daftar draft/terbit, buat/ubah/hapus lunak,
  unggah cover & gambar isi, editor Markdown + preview, slug unik, status & tanggal terbit.
- Tabel baru via migrasi: `blog_categories`, `blog_tags`, `blog_posts`, `blog_post_tags`.
- Seed 2–3 artikel contoh bertanda "Contoh".
- Commit: `feat(phase-2): ...`

## Fase 3 — Alur pengajuan baru (HRP Insight)

- Satu config skema field (`lib/request-fields.ts`) dipakai render + validasi Zod + detail.
- Field Google Form asli + email/WA terpisah + tanda tangan + layanan evaluasi kondisional.
- Upload lampiran & tanda tangan ke R2 (tipe/ukuran divalidasi server).
- State machine: `DIAJUKAN → DITINJAU → DITERIMA|DITOLAK → DITUGASKAN → DIPROSES → SELESAI`,
  setiap transisi audit.
- Halaman publik `/pengajuan/status/[token]` (baca saja, token acak 128-bit).
- HODE: dashboard + detail + terima/tolak (alasan wajib) + pilih satu STAFF + catatan.
- STAFF: "Tugas saya", siapkan item pekerjaan, kirim link (salin/WA/email abstrak, fallback
  mailto + TODO), tandai selesai.
- Service items (analisis awal/pre/post/kebermanfaatan/report) + pasangan pre/post.
- Tabel baru via migrasi: `requests`, `request_files`, `request_events`, `service_items`,
  `request_notifications` (+ kolom `role` bila perlu; memakai alias role existing).
- Commit: `feat(phase-3): ...`

## Fase 4 — Kualitas, keamanan, penutup

- Validasi & sanitasi server, CSRF/rate-limit/honeypot, token acak, akses file per token/role.
- Test: validasi field kondisional & email/WA, state machine, RBAC, token, upload, report pre/post.
- `.env.example`, README lengkap + "Rencana berikutnya" (Sebaran Mitra, Capaian & Dampak).
- Regresi: Kegiatan, Formulir, Respons, Laporan, Evaluasi, Saran & masukan tetap jalan.
- Commit: `test(phase-4): ...`

## Fase 5 — Verifikasi akhir

- Lint/typecheck/build/test, build produksi + smoke rute publik & API, deploy Cloudflare.
- Ringkasan akhir + daftar TODO manual (logo Hasnur Centre, foto tim, kredensial email, dll).

## Urutan pengerjaan

Fase 0 → 1 → 2 → 3 → 4 → 5. Tidak ada fase berikutnya yang dikerjakan sebelum fase
sebelumnya terverifikasi. Setiap perubahan database memakai file migrasi baru di `drizzle/`.
Data contoh hanya untuk development/seed, tidak pernah data produksi yang dikarang.
