'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ClipboardCheck, ArrowUpRight, CheckCircle2, RefreshCw, BarChart3 } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { api, Action, Field, PageHead, Modal, Blank, formatDate, message } from './app-ui';
import type { Member } from '@/lib/domain';
import { toast } from 'sonner';

export function ReviewPage({ user }: { user: Member }) {
    const [data, setData] = useState<any>(null), [error, setError] = useState(''), [busy, setBusy] = useState('');
    const [target, setTarget] = useState<any>(null), [note, setNote] = useState('');
    const load = useCallback(() => api('reviews').then(setData).catch(e => setError(message(e))), []);
    useEffect(() => { load(); }, [load]);

    async function approveForm(id: string) {
        setBusy('form:' + id);
        try { await api('forms/' + id + '/review', 'POST', { decision: 'approved', note: '' }); toast.success('Formulir disetujui dan diterbitkan.'); await load(); }
        catch (e) { toast.error(message(e)); }
        finally { setBusy(''); }
    }

    async function approveReport(id: string) {
        setBusy('report:' + id);
        try { await api('trainings/' + id + '/qc', 'POST', { decision: 'approved', note: '' }); toast.success('QC laporan disetujui.'); await load(); }
        catch (e) { toast.error(message(e)); }
        finally { setBusy(''); }
    }

    async function reject() {
        if (note.trim().length < 5) { toast.error('Catatan minimal 5 karakter.'); return; }
        setBusy('reject');
        try {
            if (target.type === 'form')
                await api('forms/' + target.id + '/review', 'POST', { decision: 'rejected', note: note.trim() });
            else
                await api('trainings/' + target.id + '/qc', 'POST', { decision: 'rejected', note: note.trim() });
            toast.success('Dikembalikan dengan catatan.');
            setTarget(null); setNote(''); await load();
        }
        catch (e) { toast.error(message(e)); }
        finally { setBusy(''); }
    }

    const forms = data?.forms ?? [];
    const reports = data?.reports ?? [];

    return <>
        <PageHead title="Review & QC" text="Antrean publikasi formulir dan QC laporan dari seluruh kegiatan.">
            <Action variant="outline" onClick={load}><RefreshCw size={16}/> Muat ulang</Action>
        </PageHead>
        {error ? <p className="error-box">{error}</p> : !data ? null : <>
            <section className="panel padded">
                <div className="section-heading"><div><span className="eyebrow">PUBLIKASI FORMULIR</span><h2>Menunggu review</h2><p className="muted">Periksa pertanyaan, kunci jawaban, dan batas waktu sebelum menerbitkan.</p></div><span className="status status-pending">{forms.length} menunggu</span></div>
                {!forms.length ? <Blank icon={ClipboardCheck} title="Tidak ada formulir menunggu review" text="Pengajuan baru dari Staf HRP akan muncul di sini."/> : <div className="stack" style={{ marginTop: 14 }}>
                    {forms.map((f: any) => <article key={f.id} className="panel padded" style={{ boxShadow: 'none' }}>
                        <div className="section-heading" style={{ alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                            <div><span className="eyebrow">{f.type?.toUpperCase()}</span><h3>{f.title}</h3><p className="muted">{f.training_name} · diajukan {f.submitted_by_name || 'Staf HRP'} · {formatDate(f.submitted_at)}</p></div>
                            <div className="dialog-actions" style={{ margin: 0 }}>
                                <Link className="text-link" href={'/formulir/' + f.id}>Lihat formulir <ArrowUpRight size={15}/></Link>
                                <Action busy={busy === 'form:' + f.id} onClick={() => approveForm(f.id)}><CheckCircle2 size={16}/> Setujui &amp; buka</Action>
                                <Action variant="outline" onClick={() => { setTarget({ type: 'form', id: f.id, title: f.title }); setNote(''); }}>Tolak</Action>
                            </div>
                        </div>
                        {f.review_note && <p className="notice" style={{ marginTop: 12 }}>Catatan sebelumnya: {f.review_note}</p>}
                    </article>)}
                </div>}
            </section>

            <section className="panel padded" style={{ marginTop: 18 }}>
                <div className="section-heading"><div><span className="eyebrow">QUALITY CONTROL</span><h2>Laporan menunggu QC</h2><p className="muted">Tinjau respons dan pengecualian data sebelum menyetujui laporan.</p></div><span className="status status-pending">{reports.length} menunggu</span></div>
                {!reports.length ? <Blank icon={BarChart3} title="Tidak ada laporan menunggu QC" text="Pengajuan QC dari Staf HRP akan muncul di sini."/> : <div className="stack" style={{ marginTop: 14 }}>
                    {reports.map((r: any) => <article key={r.training_id} className="panel padded" style={{ boxShadow: 'none' }}>
                        <div className="section-heading" style={{ alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                            <div><span className="eyebrow">LAPORAN KEGIATAN</span><h3>{r.training_name}</h3><p className="muted">Diajukan {r.requested_by_name || 'Staf HRP'} · {formatDate(r.requested_at)}</p></div>
                            <div className="dialog-actions" style={{ margin: 0 }}>
                                <Link className="text-link" href={'/laporan?kegiatan=' + r.training_id}>Lihat laporan <ArrowUpRight size={15}/></Link>
                                <Action busy={busy === 'report:' + r.training_id} onClick={() => approveReport(r.training_id)}><CheckCircle2 size={16}/> Setujui QC</Action>
                                <Action variant="outline" onClick={() => { setTarget({ type: 'report', id: r.training_id, title: r.training_name }); setNote(''); }}>Tolak QC</Action>
                            </div>
                        </div>
                        {r.note && <p className="notice" style={{ marginTop: 12 }}>Catatan sebelumnya: {r.note}</p>}
                    </article>)}
                </div>}
            </section>
        </>}
        <Modal open={!!target} onOpenChange={v => { if (!v) setTarget(null); }} title={target?.type === 'form' ? 'Tolak pengajuan formulir' : 'Tolak QC laporan'}>
            <div className="stack">
                <p className="muted">{target?.title}</p>
                <Field label="Catatan" hint="Minimal 5 karakter. Catatan terlihat oleh Staf HRP."><Textarea rows={4} value={note} onChange={e => setNote(e.target.value)}/></Field>
                <Action variant="destructive" busy={busy === 'reject'} onClick={reject}>Tolak &amp; kembalikan</Action>
            </div>
        </Modal>
    </>;
}
