# HRP Insight

Ringkasan perbaikan terbaru ada di [CHANGELOG-FIXES.md](CHANGELOG-FIXES.md); panduan publikasi ada di [DEPLOY.md](DEPLOY.md).

Untuk menjalankan ZIP di Windows, ikuti [MULAI-WINDOWS.md](MULAI-WINDOWS.md): jalankan `npm run setup:local` setelah instalasi dependency, lalu `npm run dev`. Admin lokal dibuat melalui terminal, dan database lokal terpisah dari situs online.

Aplikasi full stack untuk pengelolaan kegiatan pelatihan, formulir, respons, asesmen, dan laporan Research & Publication. Implementasi mengikuti proyek ZIP serta daftar revisi pengguna. Data kegiatan dan respons hanya dapat dimasukkan oleh pengguna aplikasi; data contoh untuk demo lokal dibuat melalui `npm run seed:dummy` dan tidak pernah masuk ke database produksi.

## Mulai menggunakan

Buka situs privat dan buat administrator pertama menggunakan nama, username, dan sandi minimal 12 karakter. Tidak ada email pada pembuatan akun maupun login aplikasi. Setelah masuk, tambahkan kegiatan melalui Rekap Kegiatan, lalu buat formulir dari awal atau dari koleksi template. Administrator membuat akun **Staf HRP** dan **Pimpinan** melalui Anggota Tim. Staf HRP mengelola kegiatan dan formulir yang menjadi tugasnya; Pimpinan meninjau seluruh kegiatan serta menyetujui publikasi dan QC. Akun baru wajib mengganti sandi sementara. **Pengaju** tidak memiliki akun; mereka memakai formulir pengajuan bawaan di `/ajukan` dari halaman depan.

Kolom rekap mencakup program, status, tanggal, waktu, zona waktu, durasi dalam menit, kategori, jenjang, penyelenggara, metode, lokasi, skema, harga, target peserta, perkiraan pendapatan, tim pelaksana, serta tautan pendaftaran, grup, pertemuan, materi, dan dokumentasi. Unduhan CSV mengikuti hasil pencarian dan filter. Kolom lengkap dapat ditampilkan dari halaman rekap.

Form builder menyediakan pertanyaan teks, paragraf, angka, pilihan ganda berbentuk radio, checkbox, Likert, dan Ya/Tidak. Pertanyaan baru wajib diisi secara default. Opsi Lainnya menyediakan isian dan dibatasi satu per pertanyaan. Toolbar format menggunakan ikon, menampilkan status aktif, serta mendukung tebal, miring, garis bawah, tautan dengan teks tampilan, dan hapus format. Foto PNG/JPG/WebP dan video MP4/WebM disimpan secara privat; ukuran maksimal 20 MB. Media ditampilkan segera setelah unggahan selesai dan harus disimpan bersama perubahan formulir.

Tambahkan Judul membuat judul/deskripsi pada halaman yang sama. Tambahkan Bagian memulai halaman berikutnya, dimulai dari Bagian 2. Pertanyaan yang berada sebelum pembatas pertama tetap ada di Bagian 1. Tombol tambah tetap terjangkau di bagian bawah viewport. Urutan dapat diubah melalui drag handle maupun tombol naik/turun. Identitas responden tidak ditambahkan otomatis. Tambahkan sendiri pertanyaan nama, sekolah, atau kode peserta jika memang dibutuhkan.

Formulir menggunakan satu tautan bersama yang dapat dipakai berulang. Token acak berada dalam fragmen URL, lalu dikirim ke API melalui header Authorization. Tautan dapat dicabut dan diganti, pengisian dapat ditutup atau diberi batas tanggal. Halaman peserta tidak membutuhkan akun aplikasi. Publikasi formulir mengikuti alur review: Staf HRP mengajukan, Pimpinan menyetujui atau menolak dengan catatan, dan administrator dapat menerbitkan langsung sebagai bypass. Staf HRP tetap boleh menutup formulir yang sudah terbit. Namun publikasi saat penyerahan ini masih dibatasi untuk pemilik situs oleh lapisan akses platform; siapkan akses situs atau domain perusahaan yang sesuai sebelum mendistribusikan tautan.

Untuk pairing, tambahkan pertanyaan kode peserta pada kedua asesmen, jadikan wajib diisi, lalu pilih pertanyaan tersebut di Pengaturan Formulir. Isi kode harus konsisten di kedua formulir. Tidak ada pairing berdasarkan nama secara otomatis. Kode ini tidak membuktikan identitas seseorang. Tanpa pertanyaan pairing, respons tetap diterima tetapi tidak dipasangkan. Kunci jawaban dan bobot perlu diisi pada pertanyaan yang memang dinilai; template asesmen bawaan hanya kerangka dan tidak berisi kunci pengetahuan fiktif.

Setelah respons pertama, struktur, kunci jawaban, dan konfigurasi pairing terkunci. Perubahan substantif dibuat melalui duplikat sebagai versi baru. Menghapus seluruh respons tidak membuka kunci struktur lama. Respons dapat ditinjau satu per satu, dikecualikan dari analisis dengan alasan, dipulihkan ke analisis, diekspor ke CSV oleh Staf HRP/admin, atau dihapus oleh administrator. Laporan menampilkan distribusi pilihan, mean untuk skala/angka, respons valid, jumlah pasangan, dan perubahan skor pada pasangan pretest-posttest yang sama. Skor dinormalisasi ke 0–100. QC laporan bersifat penanda: Staf HRP mengajukan, Pimpinan/admin menyetujui atau menolak dengan catatan, tetapi laporan dan ekspor tetap dapat dipakai meski QC belum disetujui. Cetak / Simpan PDF menggunakan fasilitas cetak browser.

## Peran, persetujuan publikasi, dan QC

Urutan peran yang ditampilkan adalah **admin > Staf HRP > Pimpinan > Pengaju**. Otorisasi tidak hanya memakai urutan ini; setiap aksi diperiksa berdasarkan kapabilitasnya.

| Kapabilitas | Administrator | Staf HRP | Pimpinan |
|---|---|---|---|
| Login dan pengaturan akun | Ya | Ya | Ya |
| Melihat kegiatan | Semua | Milik/ditugaskan | Semua (baca saja) |
| Membuat/mengubah kegiatan | Ya | Ya | Tidak |
| Menghapus kegiatan | Ya | Tidak | Tidak |
| Membuat/mengubah formulir dan template | Ya | Ya | Tidak |
| Mengajukan formulir untuk review | Ya | Ya | Tidak |
| Menyetujui/menolak publikasi | Ya (bypass) | Tidak | Ya |
| Menutup formulir yang sudah terbit | Ya | Ya | Ya |
| Melihat dan mengecualikan respons | Ya | Ya | Ya (untuk QC) |
| Mengekspor CSV respons | Ya | Ya | Tidak |
| Menghapus respons | Ya | Tidak | Tidak |
| Melihat laporan | Ya | Ya | Ya |
| Mengajukan QC laporan | Ya | Ya | Tidak |
| Menyetujui/menolak QC laporan | Ya | Tidak | Ya |
| Mengelola anggota, privasi, dan audit | Ya | Tidak | Tidak |

**Pengaju** adalah peran publik tanpa akun. Halaman depan membuka formulir pengajuan layanan di `/ajukan`; pengaju mengisi email atau WhatsApp, jenis layanan, lampiran, dan tanda tangan, lalu mendapat kode pelacakan serta tautan status publik `/pengajuan/status/<token>` yang bisa dibuka tanpa login. Pengajuan masuk ke workspace **Pengajuan layanan** (`/pengajuan`) untuk ditinjau Pimpinan/Admin, diterima, ditugaskan ke Staf HRP, lalu dipantau item layanannya hingga selesai. Kotak masuk **Masukan publik** (`/ajuan`) tetap dipakai untuk saran/masukan dan data pengajuan bentuk lama. Jika administrator mengisi tautan eksternal di Privasi & Akses, tautan itu yang dipakai sebagai pengganti formulir bawaan.

### Status formulir dan alur review

```text
draft -> pending -> published -> closed
           |  ^
           v  |
        rejected (revisi)
```

- `draft`: formulir disusun oleh Staf HRP/admin.
- `pending`: Staf HRP mengajukan review. Formulir dikunci dari perubahan agar yang ditinjau tidak berubah.
- `published`: Pimpinan/admin menyetujui; tautan peserta aktif.
- `rejected`: Pimpinan menolak dengan catatan minimal 5 karakter. Staf HRP merevisi lalu mengajukan lagi.
- `closed`: pengisian ditutup. Staf HRP, Pimpinan, dan admin boleh menutup formulir yang sudah terbit.

Aksi di UI: Staf HRP melihat **Ajukan review**, **Tarik pengajuan**, dan **Tutup pengisian**; Pimpinan melihat **Setujui & buka**, **Tolak dengan catatan**, dan **Tutup pengisian**; admin dapat menerbitkan langsung. Halaman **Review & QC** menampilkan antrean formulir `pending` dan laporan yang menunggu QC dari seluruh kegiatan.

Kolom review pada tabel `forms`: `submitted_by`, `submitted_at`, `reviewed_by`, `reviewed_at`, dan `review_note`. Audit mencatat `form.submit_review`, `form.submit_withdraw`, `form.approve`, `form.reject`, dan `form.closed`.

### QC laporan

QC laporan disimpan pada tabel `report_qc` per kegiatan dengan status `pending`, `approved`, atau `rejected`, catatan, pengaju, dan peninjau. QC adalah penanda kualitas, bukan penghalang: laporan dan ekspor tetap tersedia meski statusnya belum disetujui. Pimpinan dapat meninjau respons dan mengecualikan data sebagai bagian dari QC. Audit mencatat `report.qc_submit`, `report.qc_approve`, dan `report.qc_reject`.

Migrasi `drizzle/0007_roles_review_qc.sql` mengubah akun lama: `staff` menjadi `staf_hrp` dan `analyst` menjadi `pimpinan`, menambah kolom review formulir, serta membuat tabel `report_qc`. Setelah migrasi, akun Staf HRP tidak lagi dapat menerbitkan formulir secara langsung; administrator perlu meninjau penugasan kegiatan dan memastikan ada akun Pimpinan untuk menyetujui publikasi.

## Data contoh lokal

Untuk keperluan demo, `npm run seed:dummy` mengisi database **lokal** dengan data contoh deterministik: sekitar 15 kegiatan, 29 formulir, ribuan respons terpasangkan pretest/posttest dan evaluasi, template, kiriman Bantuan & Masukan, serta jejak audit. Perintah ini menghapus dan menyusun ulang data bisnis lokal setiap dijalankan, mempertahankan akun yang ada (`hrportal-admin`, `hrportal-ira`) tanpa membuat akun demo tambahan, dan memberi akses seluruh kegiatan contoh kepada akun ber-role Staf HRP (`staf_hrp`). Nama pada detail kegiatan (mis. PIC, moderator) hanyalah teks contoh. Data contoh tidak pernah ditulis ke situs online dan tidak termasuk dalam migrasi produksi. Situs private hanya boleh mengambil data nyata dari pengguna.

## Arsitektur

Frontend menggunakan React 19, TypeScript, Vinext, Tailwind, Shadcn/Radix, dan Recharts. Backend berupa API di Cloudflare Workers dengan penyimpanan relasional D1, migrasi Drizzle, serta object storage R2 untuk media. Kueri menggunakan prepared statements. Schema berada di `db/schema.ts`, migrasi di `drizzle/`, domain dan validasi di `lib/domain.ts`, aturan aplikasi di `lib/service.ts`, dan route API di `app/api/[...path]/route.ts`.

Aplikasi pada dasarnya satu organisasi per deployment. Pemisahan antaranggota menggunakan peran (admin, Staf HRP, Pimpinan) dan assignment kegiatan; aplikasi ini bukan layanan multi-tenant. Semua data bisnis disimpan di backend. Browser tidak memakai localStorage atau sessionStorage untuk menyimpan jawaban, token sesi, atau data perusahaan. Draf yang belum disimpan tetap berada di memori halaman dan akan hilang jika tab ditutup. Peringatan keluar halaman diaktifkan ketika builder belum disimpan.

Aplikasi menggunakan binding `DB` dan `BUCKET` pada `.sites/hosting.json`. Manifest menyimpan identitas Sites, bukan nilai secret. Runtime memerlukan `APP_ORIGIN`, `DATA_KEY`, dan `SETUP_MODE`. `DATA_KEY` berupa 32 byte acak dalam format 64 karakter heksadesimal. Kunci sudah dikonfigurasi sebagai secret pada publikasi privat ini dan tidak disertakan dalam source. Jangan mengganti atau menghilangkan kunci tanpa prosedur re-enkripsi seluruh ciphertext; kunci yang hilang membuat respons tidak dapat dipulihkan. `APP_ORIGIN` harus persis origin yang digunakan pengunjung untuk melindungi mutasi dari permintaan lintas situs.

`SETUP_MODE=code` (hosting sendiri) mewajibkan `SETUP_CODE` minimal 16 karakter untuk membuat administrator pertama; setelah itu ubah ke `disabled`. `SETUP_MODE=owner-private` membatasi bootstrap administrator ke request yang memiliki identitas pemilik dari dispatcher platform. Mode ini sengaja tidak bisa dipakai pada server yang langsung mempercayai header dari Internet. Setelah organisasi dibuat, endpoint setup tidak dapat membuat administrator tambahan. Untuk deployment di luar Sites, integrasikan bootstrap melalui kanal administratif tepercaya serta implementasikan storage dan proxy/auth boundary yang setara. Mengganti `APP_ORIGIN` saja belum memindahkan aplikasi ke hosting Node/Express biasa.

## Keamanan yang diimplementasikan

Sandi di-hash menggunakan scrypt dengan salt unik, N=16384, r=8, p=5. Parameter ini menggunakan sekitar 16 MiB per derivasi dan merupakan salah satu konfigurasi minimum alternatif yang direkomendasikan [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html). Native `node:crypto` digunakan karena tersedia pada [Cloudflare Workers dengan Node compatibility](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/). Plaintext sandi tidak dicatat atau disimpan.

Sesi menggunakan token acak 256-bit, hash token di database, serta cookie host-only `Secure`, `HttpOnly`, dan `SameSite=Strict`. Masa aktif maksimal delapan jam dan timeout tidak aktif satu jam. Logout, perubahan sandi, reset sandi oleh administrator, serta perubahan akses mencabut sesi terkait. Ekspor respons dan perubahan akses/privasi sensitif memerlukan autentikasi ulang jika verifikasi terakhir lebih dari lima menit. Rate limiting disimpan di D1 sehingga tidak mengandalkan memori satu Worker.

Autentikator TOTP bersifat opsional per akun dan dapat diaktifkan melalui Pengaturan Akun. Secret dienkripsi, verifikasi memakai jendela waktu 30 detik dengan toleransi satu langkah, dan counter terakhir mencegah pemakaian ulang kode. Aktivasi belum diwajibkan pada tingkat organisasi. Recovery codes dan pemulihan otomatis jika perangkat hilang belum disediakan. Pemulihan MFA pemilik memerlukan administrator infrastruktur yang berwenang. Jangan menganggap fitur ini sebagai enforcement MFA menyeluruh.

Jawaban dan token tautan yang perlu ditampilkan ulang dienkripsi dengan AES-256-GCM, nonce acak, dan konteks per record. Token akses peserta juga memiliki hash pencarian. Kode pencocokan dipseudonimkan menggunakan HMAC dan lingkup kegiatan. API peserta tidak mengirim kunci jawaban, bobot, skor individual, response lain, maupun akses dashboard. Laporan untuk Pimpinan berisi data agregat dan tidak menyediakan ekspor jawaban perorangan; Staf HRP dan admin dapat melihat respons individual sesuai kewenangannya.

Mutasi memerlukan Origin yang persis sesuai dan custom request header. Aplikasi tidak membuka CORS lintas origin. Pendekatan ini mengikuti pola [custom headers dan validasi origin OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html). Header `no-store`, `no-referrer`, `nosniff`, HSTS, pembatasan izin perangkat, noindex, dan CSP ditambahkan. CSP membatasi `default-src`, `script-src`, `style-src`, `connect-src`, `worker-src`, dan `manifest-src` ke origin sendiri, menolak `object-src`, `frame-src`, `child-src`, `base-uri`, dan pembingkaian (`frame-ancestors 'none'`, `X-Frame-Options: DENY`), serta menambahkan `upgrade-insecure-requests` hanya pada koneksi HTTPS. Inline script/style masih diizinkan untuk kompatibilitas rendering Vinext dan komponen, tetapi tidak ada arbitrary external scripts, object embedding, atau framing. Rich text disimpan sebagai span terstruktur, dirender lewat React, dan link dibatasi ke HTTP(S), sehingga tidak menggunakan HTML pengguna untuk render peserta.

Unggahan memeriksa ukuran aktual dan signature format; SVG/HTML tidak diterima. Media disajikan melalui route yang memeriksa sesi dan akses kegiatan atau token formulir aktif. Malware scanning/CDR serta penghapusan metadata EXIF belum tersedia. Ekspor CSV menetralkan awalan formula spreadsheet. Audit mencatat aktivitas relevan tanpa isi jawaban, plaintext token, sandi, atau IP mentah. Audit ini append-only melalui API aplikasi, tetapi bukan log kriptografis antitamper terhadap administrator database.

## Batas operasional yang perlu diketahui

Pengolahan interaktif respons, CSV respons, dan laporan dibatasi maksimal 5.000 respons per formulir agar sesuai memori Worker. Jika terlampaui, aplikasi menolak pengolahan dan meminta pengolahan batch; aplikasi tidak menampilkan agregat parsial seolah lengkap. Batas ini perlu diganti dengan pagination/streaming dan agregasi bertahap sebelum dipakai pada volume lebih besar. Ekspor rekap kegiatan tetap tersedia secara mandiri. Semua batas input dan unggahan ditegakkan kembali di server.

Retensi default respons 365 hari dan bisa diubah untuk respons baru. Respons kedaluwarsa tidak ditampilkan; penghapusan fisik dijalankan administrator dari Privasi & Akses. Belum ada scheduler purge otomatis, backup independen terjadwal, restore drill, SSO perusahaan, email, WhatsApp API, QR code, approval laporan berjenjang/versioned, atau integrasi Canva/Google Drive. Template tim menggunakan salinan yang tidak mengubah versi asal, tanpa workflow approval template. Fitur-fitur ini belum diklaim tersedia.

Halaman Bantuan & Masukan memungkinkan setiap anggota melaporkan error/kendala atau memberi saran pengembangan, dibatasi 10 kiriman per akun per hari dengan pengelolaan status di kotak masuk administrator. Kiriman tersimpan di database aplikasi; lampiran screenshot disimpan privat di R2. Notifikasi Telegram opsional: jika secret `TELEGRAM_TOKEN` dan `TELEGRAM_CHAT_ID` tersedia, kiriman baru diteruskan ke chat yang ditentukan secara best-effort (kegagalan pengiriman tidak menghalangi penyimpanan laporan). Tanpa secret tersebut, laporan tetap dapat dibaca melalui kotak masuk aplikasi.

Formulir publik **Pengajuan kegiatan** (`/ajukan`) dan **Saran & masukan** (`/masukan`) dapat dipakai tanpa akun. Kiriman masuk ke halaman **Ajuan publik** (`/ajuan`) yang hanya dapat dibuka admin dan Staf HRP; Pimpinan tidak melihat kotak masuk ini. Setiap kiriman memakai validasi server, honeypot, dan rate limit per IP, lalu dapat ditandai selesai atau dihapus. Tautan eksternal pada Privasi & Akses bersifat opsional dan menggantikan formulir bawaan bila diisi. Data kontak pengaju disimpan untuk tindak lanjut sampai dihapus dari kotak masuk; data ini tidak termasuk kebijakan retensi respons formulir evaluasi.

Hasil ini telah melewati pemeriksaan TypeScript, build, dan pengujian integrasi yang dijelaskan di `VALIDATION.md`. Belum dilakukan pengujian UI di browser nyata, load test, penetration test independen, atau penilaian kepatuhan hukum. Untuk pemakaian data perusahaan secara operasional, tentukan pemilik infrastruktur, backup, rotasi kunci, proses insiden, pemulihan akun, akses tim/peserta, serta kebijakan privasi perusahaan yang sebenarnya.

## Pengembangan

Gunakan Node.js 22.13 atau lebih baru serta Linux/WSL karena script starter menggunakan bash, flock, dan timeout. Pertahankan lockfile. `npm run install:ci` memasang dependency, `npm run db:generate` menghasilkan migrasi schema, `npm run typecheck` memeriksa tipe, dan `npm run test:security` menguji aturan backend dengan SQLite sementara dan object storage tiruan. `npm run build` menghasilkan Worker serta aset. Jangan menjalankan migrasi produksi manual di luar proses deploy Sites; setiap migrasi yang sudah diterapkan harus dianggap immutable.

Geist dan Poppins disajikan dari aset lokal tanpa request font pihak ketiga. Font Geist oleh Vercel dan Poppins oleh Google berlisensi SIL Open Font License 1.1. Logo HRP berasal dari ZIP yang disediakan pengguna. Tampilan tidak mengambil script, konten survei, maupun integrasi eksternal.

## Rencana berikutnya

Bagian **Sebaran Mitra / Logo Kerja Sama** dan **Capaian & Dampak** sengaja belum ditampilkan, tidak ditautkan di navigasi, tidak dikelola di workspace, dan tidak memakai tabel atau angka contoh. Tempat penyisipannya disiapkan sebagai slot kosong di `content/profile.ts` (`deferred.partnerMap` dan `deferred.impact`). Bagian tersebut baru akan ditambahkan setelah daftar mitra, logo resmi, izin penggunaan, dan angka dampak terverifikasi tersedia dari sumber resmi HRP.

Aset yang masih menunggu: logo resmi Hasnur Centre (saat ini placeholder teks **HC** di header profil), foto tim yang sudah disetujui, serta alamat email/WhatsApp/kantor resmi. Teks profil terpusat di `content/profile.ts` agar dapat ditinjau dan diperbarui tanpa mengubah komponen tampilan.

Pengiriman notifikasi email/WhatsApp untuk pengajuan masih berupa catatan internal di tabel `request_notifications`; kredensial penyedia dan petugas tindak lanjut perlu disiapkan tim HRP sebelum pengumuman publik. Rincian ada di `DEPLOY.md`.
