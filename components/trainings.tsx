'use client';
import { useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Plus, Search, Download, CalendarDays, ArrowUpRight, ArrowLeft, Edit3, Trash2, ClipboardList, MapPin, Users, Clock, ChevronRight, ChevronLeft, ImagePlus, ArrowDown, ArrowUp, ArrowUpDown, Archive, ArchiveRestore, Upload, FileSpreadsheet, FileDown, Loader2, RotateCcw, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from '@/components/ui/table';
import { api, Action, Field, Pick, Modal, Blank, PageHead, Status, formatDate, num, message, useGate } from './app-ui';
import { PROGRAMS, STATUSES, FORM_TYPES, csv, TRAINING_EXPORT_COLUMNS, TRAINING_IMPORT_FIELDS, type Training, type Member } from '@/lib/domain';
import { toast } from 'sonner';
const DETAIL_FIELDS: [
    string,
    string,
    string
][] = [['start_time', 'Waktu mulai', 'time'], ['end_time', 'Waktu selesai', 'time'], ['timezone', 'Zona waktu', 'timezone'], ['duration', 'Durasi (menit)', 'number'], ['category', 'Kategori materi', 'text'], ['grade_level', 'Jenjang', 'text'], ['organizer', 'Penyelenggara', 'text'], ['method', 'Metode', 'method'], ['scheme', 'Skema', 'scheme'], ['price', 'Harga per peserta (Rp)', 'number'], ['participant_count', 'Jumlah peserta', 'number'], ['pic', 'Penanggung jawab', 'text'], ['co_trainer', 'Co-trainer', 'text'], ['registration_link', 'Tautan pendaftaran', 'url'], ['group_link', 'Tautan grup', 'url'], ['meeting_link', 'Tautan pertemuan', 'url'], ['content_link', 'Tautan materi', 'url'], ['documentation_url', 'Tautan dokumentasi', 'url']];
const emptyTraining = { name: '', program: 'IHT', status: 'Rencana', start_date: '', end_date: '', location: '', facilitator: '', details: { timezone: 'WIB', method: 'Offline', scheme: 'Sosial' } as Record<string, string | number> };
export function TrainingDialog({ open, onOpenChange, onSaved, initial }: {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    onSaved: () => void;
    initial?: Training;
}) { const [data, setData] = useState({ ...emptyTraining }), [busy, setBusy] = useState(false), [error, setError] = useState(''), [bannerFile, setBannerFile] = useState<File | null>(null), [bannerPreview, setBannerPreview] = useState(''), [bannerVer, setBannerVer] = useState(0), [bannerOn, setBannerOn] = useState(false), [bannerUploading, setBannerUploading] = useState(false); const previewRef = useRef(''); const gate = useGate(); useEffect(() => { if (open) { setData(initial ? { ...initial, details: { ...initial.details } } : { ...emptyTraining, details: { ...emptyTraining.details } }); setError(''); setBannerFile(null); if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = ''; setBannerPreview(''); setBannerOn(Boolean(initial?.banner)); setBannerVer(v => v + 1); } }, [open, initial]); useEffect(() => () => { if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []); const set = (key: string, value: unknown) => setData(d => ({ ...d, [key]: value })); const detail = (key: string, value: unknown) => setData(d => ({ ...d, details: { ...d.details, [key]: value as string } })); async function uploadBanner(id: string, file: File) { setBannerUploading(true); try { const fd = new FormData(); fd.append('file', file); const r = await fetch('/api/trainings/' + id + '/banner', { method: 'PUT', credentials: 'same-origin', headers: { 'X-Hrportal-Request': '1' }, body: fd }); if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'Banner gagal diunggah.'); toast.success('Banner disimpan.'); return true; } catch (e) { toast.error(message(e)); return false; } finally { setBannerUploading(false); } } function pickBanner(e: React.ChangeEvent<HTMLInputElement>) { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 20 * 1024 * 1024) { setError('Ukuran gambar maksimal 20 MB.'); return; } if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(f.type)) { setError('Gunakan foto PNG, JPG, WebP, atau GIF.'); return; } setError(''); if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = URL.createObjectURL(f); setBannerPreview(previewRef.current); setBannerFile(f); if (initial) { uploadBanner(initial.id, f).then(ok => { if (ok) { setBannerOn(true); setBannerVer(v => v + 1); setBannerFile(null); if (previewRef.current) URL.revokeObjectURL(previewRef.current); previewRef.current = ''; setBannerPreview(''); } }); } } async function removeBanner() { if (!initial) return; gate.confirm('Hapus banner kegiatan?', 'Banner akan dihapus dan tidak lagi tampil di laporan maupun formulir peserta.', () => gate.sensitive(async () => { try { const r = await fetch('/api/trainings/' + initial.id + '/banner', { method: 'DELETE', credentials: 'same-origin', headers: { 'X-Hrportal-Request': '1' } }); if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'Banner gagal dihapus.'); setBannerOn(false); setBannerVer(v => v + 1); toast.success('Banner dihapus.'); } catch (e) { toast.error(message(e)); } })); } async function save(e: React.FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { const r = await api(initial ? 'trainings/' + initial.id : 'trainings', initial ? 'PUT' : 'POST', data); if (!initial && bannerFile) { const ok = await uploadBanner((r as { id: string }).id, bannerFile); if (ok) setBannerFile(null); } toast.success(initial ? 'Kegiatan disimpan.' : 'Kegiatan dibuat.'); onSaved(); } catch (e) { setError(message(e)); } finally { setBusy(false); } } const bannerPreviewSrc = bannerPreview || (initial && bannerOn ? '/api/trainings/' + initial.id + '/banner?v=' + bannerVer : ''); return <Modal open={open} onOpenChange={v => { if (!busy) onOpenChange(v); }} title={initial ? 'Edit kegiatan' : 'Buat kegiatan pelatihan'} wide><form onSubmit={save} className="stack"><div className="form-grid"><Field label="Nama kegiatan *" className="span-2"><Input required value={data.name} onChange={e => set('name', e.target.value)}/></Field><Field label="Program"><Pick value={data.program} onChange={v => set('program', v)} options={[...PROGRAMS]} label="Program"/></Field><Field label="Status"><Pick value={data.status} onChange={v => set('status', v)} options={[...STATUSES]} label="Status kegiatan"/></Field><Field label="Tanggal mulai"><Input type="date" value={data.start_date} onChange={e => set('start_date', e.target.value)}/></Field><Field label="Tanggal selesai"><Input type="date" value={data.end_date} onChange={e => set('end_date', e.target.value)}/></Field><Field label="Lokasi"><Input value={data.location} onChange={e => set('location', e.target.value)}/></Field><Field label="Trainer"><Input value={data.facilitator} onChange={e => set('facilitator', e.target.value)}/></Field>{DETAIL_FIELDS.map(([key, label, type]) => <Field key={key} label={label}>{['timezone', 'method', 'scheme'].includes(type) ? <Pick value={String(data.details[key] ?? '')} onChange={v => detail(key, v)} options={type === 'timezone' ? ['WIB', 'WITA', 'WIT'] : type === 'method' ? ['Online', 'Offline', 'Hybrid'] : ['Komersil', 'Sosial']} label={label}/> : <Input type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? (key === 'price' ? '0.01' : '1') : undefined} value={data.details[key] ?? ''} onChange={e => detail(key, e.target.value)}/>}</Field>)}<Field label="Deskripsi kegiatan" className="span-2"><Textarea rows={3} value={data.details.description ?? ''} onChange={e => detail('description', e.target.value)}/></Field><Field label="Banner kegiatan" className="span-2"><div className="banner-field">{bannerPreviewSrc ? <img className="banner-preview" src={bannerPreviewSrc} alt="Banner kegiatan"/> : <div className="banner-empty">Belum ada banner</div>}<div className="banner-actions"><input className="screenshot-input" id="training-banner-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={pickBanner}/><label className="screenshot-btn" htmlFor="training-banner-input"><ImagePlus size={16}/> {bannerFile || bannerOn ? 'Ganti banner' : 'Pilih banner'}</label>{initial && bannerOn && <Action type="button" variant="outline" disabled={bannerUploading} onClick={removeBanner}><Trash2 size={15}/> Hapus</Action>}</div><p className="field-hint">PNG, JPG, WebP, atau GIF maksimal 20 MB · disarankan 1600×400 seperti header Google Form. Banner tampil di thumbnail laporan dan di atas formulir peserta.</p></div></Field></div>{error && <p className="error-box" role="alert">{error}</p>}<div className="dialog-actions"><Action type="button" variant="outline" onClick={() => onOpenChange(false)}>Batal</Action><Action busy={busy} disabled={bannerUploading}>{initial ? 'Simpan' : 'Buat kegiatan'}<ChevronRight size={16}/></Action></div></form></Modal>; }export function downloadBlob(blob: Blob, filename: string) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function parseDateRekap(v?: string) { if (!v) return null; const d = new Date(v.length === 10 ? v + 'T12:00:00' : v); return isNaN(d.getTime()) ? null : d; }
function fmtShortDate(v?: string) { const d = parseDateRekap(v); if (!d) return '—'; return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); }
function fmtClock(v?: string | number) { const s = String(v ?? '').trim(); if (!s) return ''; const p = s.split(':').slice(0, 2); return p.length === 2 ? p.join('.') : s; }
function fmtTimeRange(t: Training) { const s = fmtClock(t.details.start_time), e = fmtClock(t.details.end_time); return (s || e) ? (s ? s + (e ? ' - ' : '') : '') + e : '—'; }
function fmtDuration(v?: string | number) { const m = Number(v || 0); if (!m) return '—'; const jp = m / 60; return (Number.isInteger(jp) ? String(jp) : jp.toFixed(1).replace(/\.0$/, '').replace('.', ',')) + ' JP (' + m + ' menit)'; }
type RekapFacets = {
    years: { year: string; active_count: number; archived_count: number }[];
    creators: { id: string; name: string; username: string; active_count: number; archived_count: number }[];
    totals?: Record<string, number>;
    programs?: { program: string; count: number }[];
};
type RekapPrefs = {
    year: string;
    status: string;
    program: string;
    creator: string;
    archived: 'active' | 'only' | 'all';
    q: string;
    sort: string;
    dir: 'asc' | 'desc';
    pageSize: number;
    page: number;
};
type RekapColumn = {
    key: string;
    label: string;
    path?: string;
    kind?: 'text' | 'date' | 'time' | 'number' | 'select' | 'readonly';
    options?: readonly string[];
    sortKey?: string;
    width?: number;
    sticky?: boolean;
    step?: string;
};
const REKAP_PREFS = 'hrp-rekap-prefs';
const REKAP_COLUMNS: RekapColumn[] = [
    { key: 'name', label: 'Nama kegiatan', path: 'name', kind: 'text', sortKey: 'name', width: 250, sticky: true },
    { key: 'start_date', label: 'Tanggal mulai', path: 'start_date', kind: 'date', sortKey: 'start_date', width: 120 },
    { key: 'end_date', label: 'Tanggal selesai', path: 'end_date', kind: 'date', sortKey: 'end_date', width: 120 },
    { key: 'start_time', label: 'Waktu mulai', path: 'details.start_time', kind: 'time', sortKey: 'details.start_time', width: 100 },
    { key: 'end_time', label: 'Waktu selesai', path: 'details.end_time', kind: 'time', sortKey: 'details.end_time', width: 100 },
    { key: 'timezone', label: 'Zona waktu', path: 'details.timezone', kind: 'select', options: ['WIB', 'WITA', 'WIT'], sortKey: 'details.timezone', width: 105 },
    { key: 'duration', label: 'Durasi (menit)', path: 'details.duration', kind: 'number', sortKey: 'details.duration', width: 110 },
    { key: 'program', label: 'Program', path: 'program', kind: 'select', options: PROGRAMS, sortKey: 'program', width: 130 },
    { key: 'category', label: 'Kategori materi', path: 'details.category', kind: 'text', sortKey: 'details.category', width: 150 },
    { key: 'grade_level', label: 'Jenjang', path: 'details.grade_level', kind: 'text', sortKey: 'details.grade_level', width: 120 },
    { key: 'organizer', label: 'Penyelenggara', path: 'details.organizer', kind: 'text', sortKey: 'details.organizer', width: 150 },
    { key: 'method', label: 'Metode', path: 'details.method', kind: 'select', options: ['Online', 'Offline', 'Hybrid'], sortKey: 'details.method', width: 110 },
    { key: 'location', label: 'Lokasi', path: 'location', kind: 'text', sortKey: 'location', width: 150 },
    { key: 'description', label: 'Judul materi sesi', path: 'details.description', kind: 'text', sortKey: 'details.description', width: 230 },
    { key: 'scheme', label: 'Skema', path: 'details.scheme', kind: 'select', options: ['Komersil', 'Sosial'], sortKey: 'details.scheme', width: 110 },
    { key: 'participant_count', label: 'Jumlah peserta', path: 'details.participant_count', kind: 'number', sortKey: 'details.participant_count', width: 120 },
    { key: 'price', label: 'Harga per peserta (Rp)', path: 'details.price', kind: 'number', sortKey: 'details.price', width: 160, step: '0.01' },
    { key: 'pic', label: 'Penanggung jawab', path: 'details.pic', kind: 'text', sortKey: 'details.pic', width: 160 },
    { key: 'facilitator', label: 'Trainer', path: 'facilitator', kind: 'text', sortKey: 'facilitator', width: 150 },
    { key: 'co_trainer', label: 'Co-trainer', path: 'details.co_trainer', kind: 'text', sortKey: 'details.co_trainer', width: 150 },
    { key: 'status', label: 'Status', path: 'status', kind: 'select', options: STATUSES, sortKey: 'status', width: 120 },
    { key: 'documentation_url', label: 'Tautan dokumentasi', path: 'details.documentation_url', kind: 'text', sortKey: 'details.documentation_url', width: 220 },
    { key: 'form_count', label: 'Formulir', kind: 'readonly', sortKey: 'form_count', width: 80 },
    { key: 'response_count', label: 'Respons', kind: 'readonly', sortKey: 'response_count', width: 80 },
    { key: 'creator', label: 'Dibuat oleh', kind: 'readonly', sortKey: 'creator', width: 175 },
    { key: 'actions', label: 'Aksi', kind: 'readonly', width: 92 }
];
const rekapCellValue = (t: Training, path: string) => path.startsWith('details.') ? String(t.details[path.slice(8)] ?? '') : String((t as unknown as Record<string, unknown>)[path] ?? '');
const rekapWithValue = (t: Training, path: string, value: string): Training => path.startsWith('details.') ? { ...t, details: { ...t.details, [path.slice(8)]: value } } : { ...t, [path]: value } as Training;
function RekapEditableCell({ value, kind = 'text', options = [], step, disabled, display, onCommit }: {
    value: string;
    kind?: RekapColumn['kind'];
    options?: readonly string[];
    step?: string;
    disabled?: boolean;
    display?: ReactNode;
    onCommit: (value: string) => void;
}) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(value);
    useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);
    if (disabled || kind === 'readonly')
        return <span className="sheet-value sheet-static">{display ?? (value || <span className="sheet-empty">—</span>)}</span>;
    if (!editing)
        return <button type="button" className="sheet-value sheet-editable" onClick={() => { setDraft(value); setEditing(true); }}>{display ?? (value || <span className="sheet-empty">—</span>)}</button>;
    if (kind === 'select')
        return <select autoFocus className="sheet-input" value={draft} onChange={e => { setDraft(e.target.value); setEditing(false); onCommit(e.target.value); }} onBlur={() => setEditing(false)}>{!options.includes('') && <option value="">—</option>}{options.map(option => <option key={option} value={option}>{option}</option>)}</select>;
    const inputType = kind === 'date' ? 'date' : kind === 'time' ? 'time' : kind === 'number' ? 'number' : 'text';
    return <input autoFocus className="sheet-input" type={inputType} step={kind === 'number' ? (step ?? '1') : undefined} value={draft} onChange={e => setDraft(e.target.value)} onBlur={() => { setEditing(false); if (draft !== value) onCommit(draft); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur(); } else if (e.key === 'Escape') { e.preventDefault(); setDraft(value); setEditing(false); } }}/>;
}
function rekapNormalizeDate(value: unknown): string {
    if (value === null || value === undefined || value === '')
        return '';
    if (value instanceof Date && !isNaN(value.getTime()))
        return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
    if (typeof value === 'number') {
        const d = new Date(Math.round((value - 25569) * 86400000));
        return isNaN(d.getTime()) ? '' : `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    }
    const text = String(value).trim();
    const match = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (match)
        return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`;
    return text.slice(0, 10);
}
function rekapNormalizeTime(value: unknown): string {
    if (value === null || value === undefined || value === '')
        return '';
    if (value instanceof Date && !isNaN(value.getTime()))
        return `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;
    if (typeof value === 'number') {
        const minutes = Math.round((value % 1) * 1440);
        return `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
    }
    return String(value).trim().slice(0, 5);
}
function rekapRecordToRow(record: Record<string, unknown>) {
    const row: Record<string, unknown> & { details: Record<string, string | number> } = { id: String(record['ID'] ?? '').trim(), version: record['Versi'] === undefined || record['Versi'] === '' ? undefined : Number(record['Versi']), name: '', program: '', status: '', start_date: '', end_date: '', location: '', facilitator: '', details: {} };
    for (const [label, target] of Object.entries(TRAINING_IMPORT_FIELDS)) {
        if (!(label in record))
            continue;
        const raw = record[label];
        if (target === 'start_date' || target === 'end_date') {
            row[target] = rekapNormalizeDate(raw);
        }
        else if (target.startsWith('details.')) {
            const key = target.slice(8);
            if (key === 'start_time' || key === 'end_time')
                row.details[key] = rekapNormalizeTime(raw);
            else if (key === 'duration' || key === 'participant_count' || key === 'price')
                row.details[key] = raw === undefined || raw === null || raw === '' ? '' : Number(raw);
            else
                row.details[key] = raw === undefined || raw === null ? '' : String(raw).trim();
        }
        else {
            row[target] = raw === undefined || raw === null ? '' : String(raw).trim();
        }
    }
    if (!row.id)
        delete row.id;
    return row as { id?: string; version?: number; name: string; program: string; status: string; start_date: string; end_date: string; location: string; facilitator: string; details: Record<string, string | number> };
}
export function TrainingImportDialog({ open, onOpenChange, onDone }: {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    onDone: () => void;
}) {
    const [parsed, setParsed] = useState<ReturnType<typeof rekapRecordToRow>[]>([]);
    const [fileName, setFileName] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [parsing, setParsing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [report, setReport] = useState<{ created: number; updated: number; errors: { row: number; message: string }[] } | null>(null);
    useEffect(() => { if (open) { setParsed([]); setFileName(''); setError(''); setReport(null); setProgress(0); setBusy(false); setParsing(false); } }, [open]);
    async function pickFile(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file)
            return;
        setParsing(true);
        setError('');
        setReport(null);
        setParsed([]);
        setFileName(file.name);
        try {
            const xlsxModule: any = await import('xlsx');
            const XLSX = xlsxModule.default ?? xlsxModule;
            const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            const records: Record<string, unknown>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
            if (!records.length)
                throw new Error('File tidak berisi baris data.');
            if (records.length > 5000)
                throw new Error('Maksimal 5.000 baris per file. Pecah file menjadi beberapa bagian.');
            const mapped = records.map(rekapRecordToRow);
            const invalid = mapped.findIndex(row => !row.name || !row.program || !row.status);
            if (invalid >= 0)
                throw new Error(`Baris ${invalid + 2}: nama kegiatan, program, dan status wajib terisi.`);
            setParsed(mapped);
        }
        catch (e) {
            setError(message(e));
        }
        finally {
            setParsing(false);
        }
    }
    async function submit() {
        if (!parsed.length || busy)
            return;
        setBusy(true);
        setReport(null);
        setError('');
        const errors: { row: number; message: string }[] = [];
        let created = 0, updated = 0;
        for (let i = 0; i < parsed.length; i += 50) {
            const chunk = parsed.slice(i, i + 50);
            try {
                const result = await api('trainings/import', 'POST', { rows: chunk });
                created += Number(result.created ?? 0);
                updated += Number(result.updated ?? 0);
            }
            catch (e) {
                const details = (e as { data?: { errors?: { row?: number; message?: string }[] } })?.data?.errors;
                if (Array.isArray(details))
                    errors.push(...details.map(detail => ({ row: Number(detail.row ?? 0) + i, message: String(detail.message ?? 'Baris gagal diimpor.') })));
                else {
                    errors.push({ row: i + 2, message: message(e) });
                    if ((e as { status?: number })?.status !== 422)
                        break;
                }
            }
            setProgress(Math.round(Math.min(1, (i + chunk.length) / parsed.length) * 100));
        }
        setBusy(false);
        setProgress(100);
        setReport({ created, updated, errors });
        if (created || updated) {
            toast.success(`${created} kegiatan dibuat, ${updated} kegiatan diperbarui.`);
            onDone();
        }
        else if (!errors.length) {
            toast.error('Tidak ada data yang diimpor.');
        }
    }
    return <Modal open={open} onOpenChange={v => { if (!busy) onOpenChange(v); }} title="Import kegiatan" description="Unggah file Excel (.xlsx) atau CSV hasil ekspor Rekap pelatihan." wide><div className="stack"><div className="import-warning"><strong>Perhatikan:</strong> baris dengan kolom <code>ID</code> dan <code>Versi</code> yang cocok akan memperbarui kegiatan lama. Baris tanpa <code>ID</code> akan dibuat sebagai kegiatan baru. Sel kosong pada baris ber-ID juga akan mengosongkan kolom terkait. Nama pembuat dan status arsip tidak berubah.</div><div className="field"><label>Berkas import</label><div className="banner-actions"><input className="screenshot-input" id="rekap-import-input" type="file" accept=".xlsx,.xls,.csv" onChange={pickFile}/><label className="screenshot-btn" htmlFor="rekap-import-input"><Upload size={16}/> {parsing ? 'Membaca…' : 'Pilih berkas'}</label></div>{fileName && <p className="field-hint">{fileName} · {parsed.length ? `${num(parsed.length)} baris siap diimpor` : 'belum ada baris valid'}</p>}</div>{error && <p className="error-box" role="alert">{error}</p>}{busy && <div className="import-progress"><div><span style={{ width: progress + '%' }}/></div><small>{progress}%</small></div>}{report && <div className="import-report">{report.created || report.updated ? <div><strong>{report.created}</strong> dibuat · <strong>{report.updated}</strong> diperbarui</div> : null}{report.errors.map((item, index) => <div className="bad" key={index}>Baris {item.row}: {item.message}</div>)}</div>}<div className="dialog-actions"><Action type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>Tutup</Action><Action type="button" busy={busy} disabled={!parsed.length || !!error} onClick={submit}><Upload size={16}/> Import {parsed.length ? num(parsed.length) + ' baris' : ''}</Action></div></div></Modal>;
}
export function TrainingsPage({ user }: {
    user: Member;
}) {
    const canEdit = user.role !== 'pimpinan';
    const isAdmin = user.role === 'admin';
    const gate = useGate();
    const [rows, setRows] = useState<Training[]>([]);
    const [facets, setFacets] = useState<RekapFacets>({ years: [], creators: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [total, setTotal] = useState(0);
    const [totalPages, setTotalPages] = useState(1);
    const [q, setQ] = useState('');
    const [year, setYear] = useState('');
    const [status, setStatus] = useState('');
    const [program, setProgram] = useState('');
    const [creator, setCreator] = useState('');
    const [archived, setArchived] = useState<'active' | 'only' | 'all'>('active');
    const [sort, setSort] = useState('start_date');
    const [dir, setDir] = useState<'asc' | 'desc'>('desc');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);
    const [ready, setReady] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [open, setOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [adding, setAdding] = useState(false);
    const [saveState, setSaveState] = useState<Record<string, 'saving' | 'saved' | 'error'>>({});
    const rowsRef = useRef<Training[]>([]);
    const dirtyRef = useRef<Set<string>>(new Set());
    const timersRef = useRef<Map<string, number>>(new Map());
    const inFlightRef = useRef<Map<string, boolean>>(new Map());
    const defaultYearRef = useRef(false);
    const loadFacets = useCallback(async () => {
        try {
            const data = await api('trainings/filters');
            setFacets(data);
        }
        catch {
            /* filter tambahan tidak wajib agar tabel tetap tampil */
        }
    }, []);
    useEffect(() => { void loadFacets(); }, [loadFacets]);
    useEffect(() => {
        let stored: Partial<RekapPrefs> = {};
        try {
            stored = JSON.parse(localStorage.getItem(REKAP_PREFS) || '{}') || {};
        }
        catch {
            stored = {};
        }
        const params = new URLSearchParams(window.location.search);
        const get = (key: string, fallback: unknown = '') => params.get(key) ?? (stored as Record<string, unknown>)[key] ?? fallback;
        const storedYear = get('year', '');
        const storedSort = String(get('sort', 'start_date'));
        const storedDir = String(get('dir', 'desc'));
        const storedSize = Number(get('size', (stored as Record<string, unknown>).pageSize ?? 50));
        const storedPage = Number(params.get('page') ?? (stored as Record<string, unknown>).page ?? 1);
        const storedArchived = String(get('arsip', 'active'));
        setYear(String(storedYear ?? ''));
        setStatus(String(get('status', '')));
        setProgram(String(get('program', '')));
        setCreator(String(get('creator', '')));
        setQ(String(get('q', '')));
        setArchived(storedArchived === 'only' || storedArchived === 'all' ? storedArchived : 'active');
        setSort(REKAP_COLUMNS.some(column => column.sortKey === storedSort) ? storedSort : 'start_date');
        setDir(storedDir === 'asc' ? 'asc' : 'desc');
        setPageSize([25, 50, 100].includes(storedSize) ? storedSize : 50);
        setPage(Number.isFinite(storedPage) && storedPage > 0 ? Math.floor(storedPage) : 1);
        defaultYearRef.current = !params.has('year') && (stored as Record<string, unknown>).year === undefined;
        setReady(true);
    }, []);
    useEffect(() => {
        if (!ready)
            return;
        const prefs: RekapPrefs = { year, status, program, creator, archived, q, sort, dir, pageSize, page };
        try {
            localStorage.setItem(REKAP_PREFS, JSON.stringify(prefs));
        }
        catch {
            /* penyimpanan lokal bisa diblokir */
        }
        const params = new URLSearchParams();
        if (q.trim())
            params.set('q', q.trim());
        if (year)
            params.set('year', year);
        if (status)
            params.set('status', status);
        if (program)
            params.set('program', program);
        if (creator)
            params.set('creator', creator);
        if (archived !== 'active')
            params.set('arsip', archived);
        if (sort !== 'start_date')
            params.set('sort', sort);
        if (dir !== 'desc')
            params.set('dir', dir);
        if (pageSize !== 50)
            params.set('size', String(pageSize));
        if (page > 1)
            params.set('page', String(page));
        const query = params.toString();
        window.history.replaceState(null, '', window.location.pathname + (query ? '?' + query : ''));
    }, [ready, year, status, program, creator, archived, q, sort, dir, pageSize, page]);
    useEffect(() => {
        if (!ready || !defaultYearRef.current || !facets.years.length)
            return;
        const current = String(new Date().getFullYear());
        defaultYearRef.current = false;
        setYear(facets.years.some(item => item.year === current) ? current : '');
    }, [ready, facets.years]);
    useEffect(() => { rowsRef.current = rows; }, [rows]);
    const filterParams = useCallback(() => {
        const params = new URLSearchParams();
        if (q.trim())
            params.set('q', q.trim());
        if (year)
            params.set('year', year);
        if (status)
            params.set('status', status);
        if (program)
            params.set('program', program);
        if (creator)
            params.set('creator', creator);
        params.set('archived', archived);
        params.set('sort', sort);
        params.set('dir', dir);
        return params;
    }, [q, year, status, program, creator, archived, sort, dir]);
    const load = useCallback(async (signal: AbortSignal) => {
        const params = filterParams();
        params.set('page', String(page));
        params.set('page_size', String(pageSize));
        const data = await api('trainings?' + params.toString(), 'GET', undefined, undefined, signal);
        setRows(data.trainings);
        setTotal(Number(data.total ?? 0));
        setTotalPages(Number(data.total_pages ?? 1));
    }, [filterParams, page, pageSize]);
    useEffect(() => {
        if (!ready)
            return;
        const controller = new AbortController();
        const timer = window.setTimeout(() => {
            setLoading(true);
            load(controller.signal)
                .then(() => setError(''))
                .catch(e => { if (!controller.signal.aborted)
                setError(message(e)); })
                .finally(() => { if (!controller.signal.aborted)
                setLoading(false); });
        }, 250);
        return () => { window.clearTimeout(timer); controller.abort(); };
    }, [ready, load, refreshKey]);
    const reloadAll = useCallback(() => { setRefreshKey(key => key + 1); void loadFacets(); }, [loadFacets]);
    function toggleSort(key: string) {
        if (sort === key)
            setDir(current => current === 'asc' ? 'desc' : 'asc');
        else {
            setSort(key);
            setDir('asc');
        }
        setPage(1);
    }
    const applyLocal = useCallback((id: string, transform: (training: Training) => Training) => {
        const next = rowsRef.current.map(training => training.id === id ? transform(training) : training);
        rowsRef.current = next;
        setRows(next);
    }, []);
    const queueSave = useCallback((id: string) => {
        dirtyRef.current.add(id);
        const existing = timersRef.current.get(id);
        if (existing)
            window.clearTimeout(existing);
        timersRef.current.set(id, window.setTimeout(() => {
            timersRef.current.delete(id);
            void flushRow(id);
        }, 450));
    }, []);
    const flushRow = useCallback(async (id: string) => {
        if (inFlightRef.current.get(id) || !dirtyRef.current.has(id))
            return;
        const row = rowsRef.current.find(training => training.id === id);
        if (!row)
            return;
        dirtyRef.current.delete(id);
        inFlightRef.current.set(id, true);
        setSaveState(current => ({ ...current, [id]: 'saving' }));
        try {
            const result = await api('trainings/' + id, 'PUT', { name: row.name, program: row.program, status: row.status, start_date: row.start_date, end_date: row.end_date, location: row.location, facilitator: row.facilitator, details: row.details, version: row.version });
            const version = Number(result.version ?? row.version + 1);
            applyLocal(id, training => ({ ...training, version }));
            setSaveState(current => ({ ...current, [id]: 'saved' }));
            window.setTimeout(() => setSaveState(current => { if (current[id] !== 'saved')
                return current; const next = { ...current }; delete next[id]; return next; }), 2500);
        }
        catch (e) {
            setSaveState(current => ({ ...current, [id]: 'error' }));
            const statusCode = (e as { status?: number })?.status;
            if (statusCode === 409) {
                toast.error('Data sudah diubah di tempat lain. Tabel dimuat ulang.');
                reloadAll();
            }
            else if (statusCode === 400) {
                toast.error('Perubahan ditolak: ' + message(e));
                reloadAll();
            }
            else {
                toast.error('Gagal menyimpan: ' + message(e));
            }
        }
        finally {
            inFlightRef.current.delete(id);
            if (dirtyRef.current.has(id))
                queueSave(id);
        }
    }, [applyLocal, queueSave, reloadAll]);
    function commitCell(id: string, path: string, value: string) {
        if (path === 'name' && !value.trim()) {
            toast.error('Nama kegiatan tidak boleh kosong.');
            reloadAll();
            return;
        }
        applyLocal(id, training => rekapWithValue(training, path, value));
        queueSave(id);
    }
    async function addRow() {
        setAdding(true);
        try {
            const start = year ? `${year}-01-01` : new Date().toISOString().slice(0, 10);
            await api('trainings', 'POST', { name: 'Kegiatan baru', program: program || 'IHT', status: status || 'Rencana', start_date: start, end_date: start, location: '', facilitator: '', details: { timezone: 'WIB', method: 'Offline', scheme: 'Sosial' } });
            if (archived === 'only')
                setArchived('active');
            toast.success('Baris baru ditambahkan. Klik sel untuk mengedit.');
            reloadAll();
        }
        catch (e) {
            toast.error(message(e));
        }
        finally {
            setAdding(false);
        }
    }
    function removeRow(training: Training) {
        gate.confirm('Hapus kegiatan?', `"${training.name}" beserta formulir dan responsnya akan dihapus permanen.`, () => gate.sensitive(async () => {
            try {
                await api('trainings/' + training.id, 'DELETE');
                toast.success('Kegiatan dihapus.');
                reloadAll();
            }
            catch (e) {
                toast.error(message(e));
            }
        }));
    }
    function toggleArchive(training: Training) {
        const restore = Boolean(training.archived);
        gate.confirm(restore ? 'Pulihkan kegiatan?' : 'Arsipkan kegiatan?', restore ? `"${training.name}" akan kembali tampil sebagai kegiatan aktif.` : `"${training.name}" akan dipindahkan ke arsip dan tidak bisa diedit sampai dipulihkan.`, () => gate.sensitive(async () => {
            try {
                await api('trainings/archive', 'POST', { ids: [training.id], archived: !restore });
                toast.success(restore ? 'Kegiatan dipulihkan.' : 'Kegiatan diarsipkan.');
                reloadAll();
            }
            catch (e) {
                toast.error(message(e));
            }
        }));
    }
    function archiveYear(restore: boolean) {
        if (!year)
            return;
        gate.confirm(restore ? `Pulihkan kegiatan tahun ${year}?` : `Arsipkan kegiatan tahun ${year}?`, restore ? `Semua kegiatan tahun ${year} akan dipulihkan.` : `Semua kegiatan tahun ${year} akan dipindahkan ke arsip.`, () => gate.sensitive(async () => {
            try {
                await api('trainings/archive', 'POST', { year, archived: !restore });
                toast.success(restore ? `Kegiatan tahun ${year} dipulihkan.` : `Kegiatan tahun ${year} diarsipkan.`);
                reloadAll();
            }
            catch (e) {
                toast.error(message(e));
            }
        }));
    }
    function exportCsv() {
        const params = filterParams();
        params.set('format', 'csv');
        const anchor = document.createElement('a');
        anchor.href = '/api/trainings/export?' + params.toString();
        anchor.rel = 'noopener';
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        toast.success('CSV sedang diunduh.');
    }
    async function exportXlsx() {
        setExporting(true);
        try {
            const xlsxModule: any = await import('xlsx');
            const XLSX = xlsxModule.default ?? xlsxModule;
            const params = filterParams();
            params.set('format', 'json');
            params.set('page_size', '1000');
            params.set('page', '1');
            const first = await api('trainings/export?' + params.toString());
            if (first.limited) {
                toast.error('Terlalu banyak data (lebih dari 10.000 baris). Persempit filter terlebih dahulu.');
                return;
            }
            let records = first.rows as Record<string, string | number>[];
            const pages = Math.ceil(Number(first.total ?? 0) / 1000);
            for (let index = 2; index <= pages; index++) {
                params.set('page', String(index));
                const next = await api('trainings/export?' + params.toString());
                records = records.concat(next.rows);
            }
            const sheet = XLSX.utils.json_to_sheet(records, { header: [...TRAINING_EXPORT_COLUMNS] });
            sheet['!cols'] = TRAINING_EXPORT_COLUMNS.map(() => ({ wch: 18 }));
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, sheet, 'Rekap');
            XLSX.writeFile(workbook, 'rekap-pelatihan-hrp-insight.xlsx');
            toast.success('Excel diunduh.');
        }
        catch (e) {
            toast.error(message(e));
        }
        finally {
            setExporting(false);
        }
    }
    function renderCell(training: Training, column: RekapColumn): ReactNode {
        if (column.key === 'creator')
            return <div className="creator-cell"><strong>{training.creator_name || '—'}</strong><small>@{training.creator_username || '—'}</small></div>;
        if (column.key === 'form_count')
            return <span className="num-cell">{training.form_count}</span>;
        if (column.key === 'response_count')
            return <span className="num-cell">{num(training.response_count)}</span>;
        if (column.key === 'actions')
            return <div className="sheet-actions">{saveState[training.id] === 'saving' && <Loader2 className="spin" size={14}/>}{saveState[training.id] === 'saved' && <Check className="ok" size={14}/>}{saveState[training.id] === 'error' && <span className="err">!</span>}{isAdmin && <button type="button" title={training.archived ? 'Pulihkan kegiatan' : 'Arsipkan kegiatan'} onClick={() => toggleArchive(training)}>{training.archived ? <ArchiveRestore size={15}/> : <Archive size={15}/>}</button>}{isAdmin && <button type="button" title="Hapus kegiatan" onClick={() => removeRow(training)}><Trash2 size={15}/></button>}</div>;
        const path = column.path ?? column.key;
        const value = rekapCellValue(training, path);
        const disabled = !canEdit || Boolean(training.archived);
        let display: ReactNode = value || <span className="sheet-empty">—</span>;
        if (column.key === 'status')
            display = <Status value={value || 'Rencana'}/>;
        else if (column.key === 'name')
            display = <span className="sheet-name">{value || <em>Tanpa nama</em>}</span>;
        const cell = <RekapEditableCell value={value} kind={column.kind} options={column.options} step={column.step} disabled={disabled} display={display} onCommit={next => commitCell(training.id, path, next)}/>;
        if (column.key === 'name')
            return <div className="sheet-name-cell">{cell}<Link href={'/kegiatan/' + training.id} className="sheet-open" title="Buka detail kegiatan"><ArrowUpRight size={14}/></Link></div>;
        return cell;
    }
    const pageStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const pageEnd = Math.min(page * pageSize, total);
    return <><PageHead title="Rekap pelatihan" text="Kelola seluruh kegiatan dalam satu tabel. Klik sel untuk mengedit langsung.">{canEdit && <Action variant="outline" onClick={exportCsv}><Download size={16}/> CSV</Action>}{canEdit && <Action variant="outline" busy={exporting} onClick={exportXlsx}><FileSpreadsheet size={16}/> Excel</Action>}{canEdit && <Action variant="outline" disabled={exporting} onClick={() => setImportOpen(true)}><Upload size={16}/> Import</Action>}{canEdit && <Action variant="outline" busy={adding} onClick={addRow}><Plus size={16}/> Tambah baris</Action>}{canEdit && <Action onClick={() => setOpen(true)}><Plus size={16}/> Buat kegiatan</Action>}</PageHead><section className="panel"><div className="filter-bar"><div className="search-field"><Search size={17}/><Input aria-label="Cari kegiatan" placeholder="Cari nama, lokasi, pembuat…" value={q} onChange={e => { setQ(e.target.value); setPage(1); }}/></div><Pick value={year} onChange={v => { setYear(v); setPage(1); }} options={[['', 'Semua tahun'], ...facets.years.map(item => [item.year, `${item.year} (${num(Number(item.active_count) + Number(item.archived_count))})`] as [string, string])]} label="Filter tahun"/><Pick value={status} onChange={v => { setStatus(v); setPage(1); }} options={[['', 'Semua status'], ...STATUSES]} label="Filter status"/><Pick value={program} onChange={v => { setProgram(v); setPage(1); }} options={[['', 'Semua program'], ...PROGRAMS]} label="Filter program"/><Pick value={creator} onChange={v => { setCreator(v); setPage(1); }} options={[['', 'Semua pembuat'], ...facets.creators.map(item => [item.id, `${item.name} (@${item.username})`] as [string, string])]} label="Filter pembuat"/><Pick value={archived} onChange={v => { setArchived(v === 'only' || v === 'all' ? v : 'active'); setPage(1); }} options={[['active', 'Aktif saja'], ['only', 'Arsip saja'], ['all', 'Aktif + arsip']]} label="Filter arsip"/>{isAdmin && year && <Action variant="outline" onClick={() => archiveYear(archived === 'only')}>{archived === 'only' ? <><ArchiveRestore size={15}/> Pulihkan {year}</> : <><Archive size={15}/> Arsipkan {year}</>}</Action>}</div>{error ? <Blank title="Rekap belum termuat" text={error}><Action onClick={reloadAll}>Coba lagi</Action></Blank> : !loading && !rows.length ? <Blank icon={CalendarDays} title={q || year || status || program || creator || archived !== 'active' ? 'Tidak ada kegiatan yang cocok' : 'Rekap pelatihan masih kosong'} text="">{canEdit && archived !== 'only' && <Action variant="outline" onClick={addRow}><Plus size={16}/> Tambah baris</Action>}</Blank> : <div className="sheet-scroll"><table className="sheet-table"><thead><tr>{REKAP_COLUMNS.map(column => <th key={column.key} className={[column.sticky ? 'col-name' : '', column.sortKey ? 'sortable' : ''].filter(Boolean).join(' ')} style={column.width ? { minWidth: column.width } : undefined} onClick={column.sortKey ? () => toggleSort(column.sortKey!) : undefined}><span className="th-inner">{column.label}{column.sortKey && (sort === column.sortKey ? (dir === 'asc' ? <ArrowUp size={13}/> : <ArrowDown size={13}/>) : <ArrowUpDown className="sort-idle" size={13}/>)}</span></th>)}</tr></thead><tbody>{rows.map(training => <tr key={training.id} className={training.archived ? 'archived' : undefined}>{REKAP_COLUMNS.map(column => <td key={column.key} className={column.sticky ? 'col-name' : undefined} style={column.width ? { minWidth: column.width } : undefined}>{column.key === 'creator' && training.archived ? <div className="creator-cell"><strong>{training.creator_name || '—'}<span className="sheet-badge">Arsip</span></strong><small>@{training.creator_username || '—'}</small></div> : renderCell(training, column)}</td>)}</tr>)}</tbody></table>{loading && <div className="sheet-loading"><Loader2 className="spin" size={18}/> Memuat kegiatan…</div>}</div>}<div className="table-footer"><span>Menampilkan {num(pageStart)}–{num(pageEnd)} dari {num(total)} kegiatan{loading ? ' · memuat…' : ''}</span><div className="sheet-pager"><Pick value={String(pageSize)} onChange={v => { setPageSize(Number(v)); setPage(1); }} options={[['25', '25 / halaman'], ['50', '50 / halaman'], ['100', '100 / halaman']]} label="Baris per halaman"/><Action variant="outline" disabled={page <= 1 || loading} onClick={() => setPage(current => Math.max(1, current - 1))}><ChevronLeft size={15}/></Action><span>Halaman {page} / {totalPages}</span><Action variant="outline" disabled={page >= totalPages || loading} onClick={() => setPage(current => Math.min(totalPages, current + 1))}><ChevronRight size={15}/></Action></div></div></section><TrainingDialog open={open} onOpenChange={setOpen} onSaved={() => { setOpen(false); reloadAll(); }}/><TrainingImportDialog open={importOpen} onOpenChange={setImportOpen} onDone={reloadAll}/></>;
}

export function NewFormModal({ open, onOpenChange, trainingId, template, onSaved }: {
    open: boolean;
    onOpenChange: (v: boolean) => void;
    trainingId?: string;
    template?: any;
    onSaved?: (id: string) => void;
}) { const router = useRouter(); const [trainings, setTrainings] = useState<Training[]>([]), [tid, setTid] = useState(trainingId ?? ''), [title, setTitle] = useState(''), [type, setType] = useState('kebutuhan'), [busy, setBusy] = useState(false), [error, setError] = useState(''); useEffect(() => { if (open) {
    setTitle(template?.title ?? '');
    setType(template?.type ?? 'kebutuhan');
    setTid(trainingId ?? '');
    setError('');
    if (!trainingId)
        api('trainings/options').then(d => setTrainings(d.trainings)).catch(e => setError(message(e)));
} }, [open, template, trainingId]); async function save(e: React.FormEvent) { e.preventDefault(); if (!tid) {
    setError('Pilih kegiatan.');
    return;
} setBusy(true); try {
    const r = await api('trainings/' + tid + '/forms', 'POST', { title, type, template_id: template?.id });
    if (onSaved)
        onSaved(r.id);
    else
        router.push('/formulir/' + r.id);
}
catch (e) {
    setError(message(e));
}
finally {
    setBusy(false);
} } return <Modal open={open} onOpenChange={onOpenChange} title={template ? 'Gunakan template' : 'Buat formulir'}><form onSubmit={save} className="stack">{!trainingId && <Field label="Kegiatan pelatihan"><Pick value={tid} onChange={setTid} options={[["", 'Pilih kegiatan'], ...trainings.map(t => [t.id, t.name] as [
        string,
        string
    ])]} label="Kegiatan pelatihan"/>{!trainings.length && <Link className="text-link" href="/kegiatan">Buat kegiatan dulu</Link>}</Field>}<Field label="Judul formulir"><Input required value={title} onChange={e => setTitle(e.target.value)}/></Field><Field label="Jenis formulir"><Pick value={type} onChange={setType} options={FORM_TYPES as [
    string,
    string
][]} label="Jenis formulir"/></Field>{error && <p className="error-box">{error}</p>}<Action busy={busy}>Buat formulir<ChevronRight size={16}/></Action></form></Modal>; }
export function TrainingDetail({ id, user }: {
    id: string;
    user: Member;
}) { const [data, setData] = useState<any>(null), [error, setError] = useState(''), [edit, setEdit] = useState(false), [create, setCreate] = useState(false), [members, setMembers] = useState<Member[]>([]), [assigned, setAssigned] = useState<string[]>([]); const gate = useGate(); const router = useRouter(); const load = useCallback(async () => { try {
    const d = await api('trainings/' + id);
    setData(d);
    setAssigned(d.member_ids);
    setError('');
}
catch (e) {
    setError(message(e));
} }, [id]); useEffect(() => { load(); if (user.role === 'admin')
    api('members').then(d => setMembers(d.members)).catch(() => { }); }, [load, user.role]); if (error)
    return <Blank title="Kegiatan belum dapat dibuka" text={error}><Link href="/kegiatan">Kembali ke rekap</Link></Blank>; if (!data)
    return null; const t = data.training; return <><Link className="back-link" href="/kegiatan"><ArrowLeft size={15}/> Rekap pelatihan</Link>{t.banner && <img className="detail-banner" src={'/api/trainings/' + id + '/banner'} alt={t.name}/>}<PageHead eyebrow={t.program} title={t.name}><Status value={t.status}/>{user.role !== 'pimpinan' && <Action variant="outline" onClick={() => setEdit(true)}><Edit3 size={16}/> Edit kegiatan</Action>}<Link href={'/laporan?kegiatan=' + id} className="button-link">Lihat laporan <ArrowUpRight size={16}/></Link></PageHead><div className="detail-meta"><span><CalendarDays size={17}/>{formatDate(t.start_date)}</span><span><MapPin size={17}/>{t.location || '—'}</span><span><Clock size={17}/>{t.details.duration ? `${t.details.duration} menit` : '—'}</span><span><Users size={17}/>{t.details.participant_count || 0} jumlah peserta</span></div><Tabs defaultValue="forms" className="content-tabs"><TabsList variant="line"><TabsTrigger value="forms">Formulir <span className="count-badge">{data.forms.length}</span></TabsTrigger><TabsTrigger value="details">Rincian kegiatan</TabsTrigger>{user.role === 'admin' && <TabsTrigger value="access">Akses tim</TabsTrigger>}</TabsList><TabsContent value="forms"><div className="section-heading"><h2>Instrumen evaluasi</h2>{user.role !== 'pimpinan' && <Action onClick={() => setCreate(true)}><Plus size={16}/> Tambah formulir</Action>}</div>{!data.forms.length ? <div className="panel"><Blank icon={ClipboardList} title="Belum ada formulir di kegiatan ini" text="">{user.role !== 'pimpinan' && <Link href="/formulir?tab=template" className="text-link">Pilih dari template <ArrowUpRight size={15}/></Link>}</Blank></div> : <div className="form-cards">{data.forms.map((f: any) => <Link href={user.role === 'pimpinan' ? '/laporan?kegiatan=' + id : '/formulir/' + f.id} key={f.id} className="form-card"><div className="form-card-top"><span className="form-icon"><ClipboardList size={23}/></span><Status value={f.status}/></div><div><span className="eyebrow">{FORM_TYPES.find(v => v[0] === f.type)?.[1]}</span><h3>{f.title}</h3></div><div className="form-card-footer"><span>{f.questions.filter((q: any) => !['section', 'pagebreak'].includes(q.type)).length} pertanyaan · {f.response_count} respons</span><ArrowUpRight size={18}/></div></Link>)}</div>}</TabsContent><TabsContent value="details"><section className="panel padded"><h2>Informasi pelaksanaan</h2><dl className="detail-grid">{[['Program', t.program], ['Status', t.status], ['Tanggal mulai', formatDate(t.start_date)], ['Tanggal selesai', formatDate(t.end_date)], ['Lokasi', t.location], ['Trainer', t.facilitator], ...DETAIL_FIELDS.map(([key, label]) => [label, t.details[key]])].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v ? String(v) : '—'}</dd></div>)}</dl>{t.details.description && <p>{t.details.description}</p>}</section>{user.role === 'admin' && <div className="danger-zone"><Action variant="destructive" onClick={() => gate.confirm('Hapus kegiatan ini?', 'Semua formulir, respons, dan media ikut terhapus.', () => gate.sensitive(async () => { await api('trainings/' + id, 'DELETE'); router.push('/kegiatan'); }))}><Trash2 size={16}/> Hapus kegiatan</Action></div>}</TabsContent><TabsContent value="access"><section className="panel padded narrow"><h2>Anggota yang dapat mengakses</h2><p className="muted">Admin dan pembuat kegiatan otomatis memiliki akses.</p><div className="member-checks">{members.filter(m => m.active && m.role !== 'admin' && m.id !== t.created_by).map(m => <label key={m.id}><Checkbox checked={assigned.includes(m.id)} onCheckedChange={v => setAssigned(a => v ? [...a, m.id] : a.filter(i => i !== m.id))}/><span>{m.name}<small>{m.username} · {m.role}</small></span></label>)}</div><Action onClick={async () => { try {
    await gate.sensitive(async () => { await api('trainings/' + id + '/members', 'PUT', { member_ids: assigned }); toast.success('Akses diubah.'); });
}
catch (e) {
    toast.error(message(e));
} }}>Simpan akses</Action></section></TabsContent></Tabs><TrainingDialog open={edit} onOpenChange={setEdit} initial={t} onSaved={() => { setEdit(false); load(); }}/><NewFormModal open={create} onOpenChange={setCreate} trainingId={id}/></>; }
