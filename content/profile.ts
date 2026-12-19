/**
 * Single source of truth for the public company profile copy.
 * UI strings stay in Indonesian; identifiers and comments stay in English.
 */
export type ProfileLink = { label: string; href: string; sectionId?: string };

export const profileContent = {
  brand: {
    shortName: 'HRP',
    name: 'HAFECS Research & Publication',
    owner: 'Yayasan Hasnur Centre',
    logo: '/images/logo-hrp.jpg',
    logoAlt: 'Logo HRP — HAFECS Research & Publication',
    // TODO: add the official Hasnur Centre logo file when the asset is approved.
    partnerLogo: null as string | null,
    partnerName: 'Hasnur Centre',
    partnerTagline: 'Bakti untuk Banua, Bakti untuk Bangsa',
  },
  nav: [
    { label: 'Profil', href: '/#profil', sectionId: 'profil' },
    { label: 'Layanan', href: '/#layanan', sectionId: 'layanan' },
    { label: 'Kolaborasi', href: '/#kolaborasi', sectionId: 'kolaborasi' },
    { label: 'Tim', href: '/#tim', sectionId: 'tim' },
    { label: 'Kontak', href: '/#kontak', sectionId: 'kontak' },
    { label: 'Blog', href: '/blog' },
    { label: 'HRP Insight', href: '/insight' },
  ] satisfies ProfileLink[],
  hero: {
    eyebrow: 'YAYASAN HASNUR CENTRE · HRP',
    title: 'Dari pertanyaan lapangan menjadi ',
    accent: 'bukti yang dipercaya.',
    description:
      'HRP (HAFECS Research & Publication) membantu tim, unit kerja, dan mitra merancang riset, mengumpulkan data, serta menyajikan hasil yang dapat dipakai untuk keputusan nyata.',
    primary: { label: 'Ajukan layanan', href: '/insight#formulir' },
    secondary: { label: 'Baca cerita riset', href: '/blog' },
    note: 'Riset dirancang sederhana, dijalankan rapi, dan dikembalikan ke orang yang membutuhkannya.',
  },
  aboutFoundation: {
    eyebrow: 'TENTANG YAYASAN',
    title: 'Berangkat dari Banua, untuk kemaslahatan bersama.',
    paragraphs: [
      'Yayasan Hasnur Centre hadir sebagai wadah pengembangan sumber daya dan pemberdayaan. Kami meyakini bahwa perubahan yang bertahan dimulai dari pemahaman yang jujur atas kondisi lapangan.',
      'Di bawah naungan yayasan, HRP mengambil peran sebagai unit riset dan publikasi: menerjemahkan pertanyaan menjadi desain kajian, lalu mengembalikan hasilnya dalam bentuk yang mudah digunakan.',
    ],
  },
  aboutHrp: {
    eyebrow: 'APA ITU HRP',
    title: 'Riset dan publikasi yang dekat dengan lapangan.',
    paragraphs: [
      'HRP adalah tim yang mendampingi proses riset dari awal sampai akhir: merumuskan pertanyaan, menyiapkan instrumen, mengumpulkan data, menganalisis, dan menyusun laporan.',
      'Kami tidak hanya menghasilkan angka. Setiap hasil dikembalikan dengan konteks, batasan, dan rekomendasi agar dapat dipertanggungjawabkan saat dipakai.',
    ],
    points: [
      { title: 'Sesuai kebutuhan', text: 'Desain kajian mengikuti pertanyaan dan tujuan kegiatan, bukan template seragam.' },
      { title: 'Data dijaga', text: 'Akses dibatasi dan informasi peserta diperlakukan secara rahasia.' },
      { title: 'Hasil dibaca ulang', text: 'Laporan disusun agar pemangku keputusan dapat memahami dan menindaklanjutinya.' },
    ],
  },
  visionMission: {
    eyebrow: 'VISI & MISI',
    title: 'Arah yang kami jaga.',
    vision: 'Menjadi mitra riset yang dipercaya untuk mengubah pertanyaan lapangan menjadi bukti yang membantu keputusan.',
    missions: [
      'Mendampingi perumusan pertanyaan dan desain pengukuran yang tepat.',
      'Menjaga kualitas data melalui proses yang transparan dan dapat ditelusuri.',
      'Menyajikan hasil riset dalam bentuk yang mudah dipahami dan ditindaklanjuti.',
    ],
  },
  startingPoint: {
    eyebrow: 'TITIK BERANGKAT',
    title: 'Sebelum ada angka, ada pertanyaan yang perlu dijawab.',
    description: 'Setiap kolaborasi dimulai dari tiga hal sederhana yang sama.',
    items: [
      { title: 'Pertanyaan lapangan', text: 'Apa yang benar-benar ingin diketahui, dan untuk keputusan apa jawabannya dipakai?' },
      { title: 'Data yang dapat dipercaya', text: 'Bagaimana informasi dikumpulkan secara konsisten dan aman?' },
      { title: 'Manfaat yang kembali', text: 'Siapa yang membaca hasilnya, dan apa yang akan berubah setelahnya?' },
    ],
  },
  journey: {
    eyebrow: 'DARI PERTANYAAN KE BUKTI',
    title: 'Lima langkah yang kami tempuh bersama.',
    steps: [
      { title: 'Mendengar', text: 'Memahami konteks kegiatan, kendala, dan keputusan yang hendak diambil.' },
      { title: 'Merumuskan', text: 'Menyepakati pertanyaan riset dan indikator yang akan diukur.' },
      { title: 'Menyiapkan', text: 'Menyusun instrumen, mekanisme pengumpulan, dan pedoman kualitas data.' },
      { title: 'Mengolah', text: 'Memeriksa, menganalisis, dan menginterpretasi data dengan batasan yang jelas.' },
      { title: 'Menyampaikan', text: 'Menyajikan laporan, visualisasi, dan rekomendasi yang bisa ditindaklanjuti.' },
    ],
  },
  solutionAreas: {
    eyebrow: '7 AREA SOLUSI',
    title: 'Layanan yang dapat disusun sesuai kebutuhan.',
    intro: 'Pilih satu bagian atau gabungkan beberapa area dalam satu pendampingan.',
    items: [
      {
        title: 'Survei analisis awal',
        summary: 'Memetakan kondisi dan kebutuhan sebelum kegiatan dirancang.',
        detail: 'Kuesioner atau wawancara singkat membantu melihat titik awal, hambatan, dan ekspektasi peserta.',
      },
      {
        title: 'Pembuatan instrumen test',
        summary: 'Menyiapkan pengukuran pengetahuan atau kemampuan yang terarah.',
        detail: 'Butir soal, kunci, dan pedoman penilaian disusun mengikuti tujuan pembelajaran yang disepakati.',
      },
      {
        title: 'Pembuatan instrumen non-test',
        summary: 'Menangkap sikap, pengalaman, dan kebutuhan yang tidak diukur dengan skor.',
        detail: 'Angket, pedoman wawancara, dan format observasi disesuaikan dengan konteks lapangan.',
      },
      {
        title: 'Pre-test',
        summary: 'Merekam kondisi awal peserta sebelum intervensi atau pelatihan.',
        detail: 'Pengukuran awal berpasangan dengan post-test agar perubahan dapat dibandingkan secara adil.',
      },
      {
        title: 'Post-test',
        summary: 'Melihat perubahan setelah kegiatan berjalan.',
        detail: 'Hasil disajikan sebagai perbandingan, bukan sekadar nilai tunggal yang berdiri sendiri.',
      },
      {
        title: 'Survei kebermanfaatan',
        summary: 'Memahami manfaat yang dirasakan setelah program berjalan.',
        detail: 'Tanggapan peserta dan pemangku kepentingan dirangkum untuk perbaikan program berikutnya.',
      },
      {
        title: 'Report',
        summary: 'Menyusun laporan yang siap dibaca dan ditindaklanjuti.',
        detail: 'Laporan memuat ringkasan, visualisasi sederhana, catatan batasan, dan rekomendasi.',
      },
    ],
  },
  examples: {
    eyebrow: 'CONTOH PENERAPAN',
    title: 'Ilustrasi penggunaan layanan.',
    note: 'Contoh berikut menggambarkan bentuk penerapan, bukan data hasil riset tertentu.',
    items: [
      {
        title: 'Evaluasi pelatihan',
        text: 'Membandingkan pemahaman peserta sebelum dan sesudah pelatihan untuk melihat perubahan yang terjadi.',
      },
      {
        title: 'Survei kebermanfaatan',
        text: 'Memetakan manfaat yang dirasakan peserta dan bagian program yang perlu diperbaiki.',
      },
      {
        title: 'Penyusunan instrumen',
        text: 'Menyiapkan kuesioner dan pedoman wawancara yang selaras dengan tujuan kegiatan.',
      },
    ],
  },
  researchProcess: {
    eyebrow: 'PROSES RISET',
    title: 'Tujuh tahapan yang dapat dipantau bersama.',
    steps: [
      'Identifikasi kebutuhan dan konteks kegiatan.',
      'Penetapan tujuan serta pertanyaan riset.',
      'Penyusunan desain, instrumen, dan sampel.',
      'Uji coba instrumen dan perbaikan butir.',
      'Pengumpulan data dengan pedoman yang sama.',
      'Analisis, interpretasi, dan pemeriksaan kualitas.',
      'Pelaporan serta rencana tindak lanjut.',
    ],
  },
  collaboration: {
    eyebrow: 'MODEL KOLABORASI',
    title: 'Tiga cara bekerja bersama HRP.',
    models: [
      {
        title: 'Konsultasi terarah',
        text: 'Cocok ketika Anda sudah memiliki rencana dan memerlukan masukan atas desain atau instrumen.',
        fit: 'Fokus pada pertanyaan dan desain.',
      },
      {
        title: 'Pendampingan penuh',
        text: 'HRP mendampingi proses dari perumusan pertanyaan hingga laporan akhir.',
        fit: 'Cocok untuk kegiatan dengan banyak tahapan.',
      },
      {
        title: 'Kemitraan riset',
        text: 'Tim gabungan merumuskan kajian, berbagi peran, dan bersama menyebarluaskan hasil.',
        fit: 'Dibuka untuk unit kerja dan lembaga mitra.',
      },
    ],
  },
  partners: {
    eyebrow: 'MITRA',
    title: 'Kolaborasi dibangun dari kepercayaan.',
    paragraphs: [
      'Kami bekerja bersama unit kerja, lembaga pendidikan, dan mitra pembangunan yang memiliki pertanyaan lapangan serta komitmen menggunakan hasil riset.',
      'Setiap kerja sama disepakati dengan jelas sejak awal: tujuan, peran, jadwal, pengelolaan data, dan bentuk hasil yang akan diserahkan.',
    ],
  },
  // Deferred sections stay here as empty insertion slots. They are intentionally
  // not rendered, linked, administered, or shown as real data yet.
  deferred: {
    partnerMap: null as null | unknown,
    impact: null as null | unknown,
  },
  team: {
    eyebrow: 'TIM',
    title: 'Orang di balik proses riset.',
    description: 'Tim HRP menjadi penghubung antara pertanyaan lapangan dan hasil yang dapat digunakan.',
    // TODO: add approved photos when available; initials are used until then.
    members: [
      { name: 'Ira', role: 'Tim HRP', initials: 'IR' },
      { name: 'Alya', role: 'Tim HRP', initials: 'AL' },
      { name: 'Sirah', role: 'Tim HRP', initials: 'SI' },
      { name: 'Anis', role: 'Tim HRP', initials: 'AN' },
    ],
  },
  contact: {
    eyebrow: 'KONTAK',
    title: 'Mari mulai dari pertanyaan Anda.',
    description:
      'Gunakan formulir layanan untuk menyampaikan kebutuhan. Tim HRP akan menindaklanjuti melalui kanal yang Anda pilih.',
    // TODO: fill with official contacts when approved by HRP.
    email: '',
    whatsapp: '',
    address: '',
    actions: [
      { label: 'Ajukan layanan', href: '/insight#formulir' },
      { label: 'Lihat artikel', href: '/blog' },
    ] satisfies ProfileLink[],
  },
  footer: {
    note: 'Dikelola oleh HRP di bawah Yayasan Hasnur Centre.',
    links: [
      { label: 'Kebijakan privasi', href: '/insight#privasi' },
      { label: 'Workspace', href: '/ringkasan' },
    ] satisfies ProfileLink[],
  },
};

export type ProfileContent = typeof profileContent;
