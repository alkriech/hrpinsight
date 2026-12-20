import { z } from 'zod';

export const REQUEST_SERVICE_TYPES = [
  { value: 'pre_post_test', label: 'Pre-test & Post-test' },
  { value: 'post_test', label: 'Post-test saja' },
  { value: 'analisis_awal', label: 'Analisis kebutuhan/awal' },
  { value: 'kebermanfaatan', label: 'Evaluasi kebermanfaatan' },
  { value: 'laporan_evaluasi', label: 'Laporan evaluasi' },
] as const;

export type RequestServiceType = typeof REQUEST_SERVICE_TYPES[number]['value'];

export const REQUEST_STATUSES = ['DIAJUKAN', 'DITINJAU', 'DITERIMA', 'DITOLAK', 'DITUGASKAN', 'DIPROSES', 'SELESAI'] as const;
export type RequestStatus = typeof REQUEST_STATUSES[number];

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  DIAJUKAN: 'Diajukan',
  DITINJAU: 'Ditinjau',
  DITERIMA: 'Diterima',
  DITOLAK: 'Ditolak',
  DITUGASKAN: 'Ditugaskan',
  DIPROSES: 'Diproses',
  SELESAI: 'Selesai',
};

export const REQUEST_ALLOWED_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  DIAJUKAN: ['DITINJAU', 'DITERIMA', 'DITOLAK'],
  DITINJAU: ['DITERIMA', 'DITOLAK'],
  DITERIMA: ['DITUGASKAN', 'DITOLAK'],
  DITOLAK: [],
  DITUGASKAN: ['DIPROSES'],
  DIPROSES: ['SELESAI'],
  SELESAI: [],
};

export const REQUEST_FIELD_CONFIG = [
  { key: 'full_name', label: 'Nama lengkap', required: true, max: 120 },
  { key: 'institution_origin', label: 'Asal instansi', required: true, max: 150 },
  { key: 'whatsapp', label: 'Nomor WhatsApp', required: false, max: 40 },
  { key: 'email', label: 'Email', required: false, max: 200 },
  { key: 'position', label: 'Jabatan', required: true, max: 120 },
  { key: 'institution_name', label: 'Nama instansi', required: true, max: 180 },
  { key: 'general_purpose', label: 'Tujuan umum', required: true, max: 2000 },
  { key: 'specific_purpose', label: 'Tujuan spesifik', required: true, max: 2000 },
  { key: 'expectations', label: 'Ekspektasi', required: true, max: 2000 },
  { key: 'requested_activity', label: 'Kegiatan yang diminta', required: true, max: 200 },
  { key: 'preferred_date', label: 'Tanggal pelaksanaan yang diinginkan', required: true, max: 10 },
  { key: 'audience', label: 'Audiens/target peserta', required: true, max: 200 },
  { key: 'participant_count', label: 'Jumlah peserta', required: true, max: 100000 },
  { key: 'service_types', label: 'Jenis layanan evaluasi', required: true, max: 10 },
  { key: 'hrp_contact', label: 'Sumber info HRP / kontak HRP', required: false, max: 200 },
  { key: 'signature_name', label: 'Nama penanda tangan', required: true, max: 120 },
] as const;

export type RequestFieldKey = typeof REQUEST_FIELD_CONFIG[number]['key'];
export const REQUEST_FIELD_MAP = Object.fromEntries(REQUEST_FIELD_CONFIG.map(field => [field.key, field])) as Record<RequestFieldKey, typeof REQUEST_FIELD_CONFIG[number]>;

const dateString = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.').refine(value => {
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Tanggal tidak valid.');

export const publicRequestSchema = z.object({
  hp: z.string().max(200).optional().default(''),
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter.').max(120),
  institution_origin: z.string().trim().min(2, 'Asal instansi wajib diisi.').max(150),
  whatsapp: z.string().trim().max(40).default(''),
  email: z.string().trim().max(200).default(''),
  position: z.string().trim().min(2, 'Jabatan wajib diisi.').max(120),
  institution_name: z.string().trim().min(2, 'Nama instansi wajib diisi.').max(180),
  general_purpose: z.string().trim().min(10, 'Tujuan umum minimal 10 karakter.').max(2000),
  specific_purpose: z.string().trim().min(10, 'Tujuan spesifik minimal 10 karakter.').max(2000),
  expectations: z.string().trim().min(5, 'Ekspektasi minimal 5 karakter.').max(2000),
  requested_activity: z.string().trim().min(3, 'Kegiatan yang diminta wajib diisi.').max(200),
  preferred_date: dateString,
  audience: z.string().trim().min(2, 'Audiens/target peserta wajib diisi.').max(200),
  participant_count: z.coerce.number().int().min(1, 'Jumlah peserta minimal 1.').max(100000),
  service_types: z.array(z.enum(REQUEST_SERVICE_TYPES.map(item => item.value) as [RequestServiceType, ...RequestServiceType[]])).min(1, 'Pilih minimal satu jenis layanan evaluasi.').max(10),
  hrp_contact: z.string().trim().max(200).default(''),
  signature_name: z.string().trim().min(2, 'Nama penanda tangan wajib diisi.').max(120),
}).superRefine((value, ctx) => {
  const email = value.email.trim();
  const whatsapp = value.whatsapp.trim();
  if (!email && !whatsapp) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['email'], message: 'Isi email atau nomor WhatsApp.' });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['email'], message: 'Format email tidak valid.' });
  }
  if (whatsapp && whatsapp.replace(/\D/g, '').length < 8) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['whatsapp'], message: 'Nomor WhatsApp tidak valid.' });
  }
});

export const requestStatusUpdateSchema = z.object({
  note: z.string().trim().max(2000).default(''),
});

export const requestAssignSchema = z.object({
  staff_id: z.string().trim().min(1, 'Pilih staf.'),
  note: z.string().trim().max(2000).default(''),
});

export const requestRejectSchema = z.object({
  reason: z.string().trim().min(5, 'Alasan penolakan minimal 5 karakter.').max(2000),
});

export function canTransitionRequest(from: RequestStatus, to: RequestStatus) {
  return REQUEST_ALLOWED_TRANSITIONS[from].includes(to);
}
