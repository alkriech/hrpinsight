'use client';
import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Download, Printer, BarChart3, ClipboardList, ChevronLeft, ChevronRight, Eye, Folder, Trash2, FilterX, RotateCcw, Users, TrendingUp, FileCheck2, Search, Sparkles, Copy, RefreshCw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from '@/components/ui/table';
import { api, ApiError, Action, Field, PageHead, Blank, Pick, Modal, formatDate, num, message, useGate } from './app-ui';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { downloadBlob } from './trainings';
import { RichLabel } from './rich-editor';
import type { Training, Member, Question } from '@/lib/domain';
import { toast } from 'sonner';

function pct(n: number, total: number) { return total ? Math.round(n / total * 1000) / 10 : 0; }
function fmtPct(n: number) { return Number(n || 0).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%'; }
function isTextType(type: string) { return type === 'short_text' || type === 'long_text'; }

function renderSummaryText(text: string) {
  const raw = String(text || '').trim();
  let lead: ReactNode = null;
  let body = raw;
  const colon = raw.indexOf(':');
  if (colon > 0 && colon <= 72 && !/https?:/i.test(raw.slice(0, colon))) {
    lead = <strong className="summary-lead">{raw.slice(0, colon + 1)} </strong>;
    body = raw.slice(colon + 1).trimStart();
  }
  const re = /(\d+(?:[.,]\d+)?\s*%|\(\s*n\s*=\s*\d+\s*\)|\bn\s*=\s*\d+\b)/gi;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(body))) {
    if (m.index > last) out.push(<span key={'t' + k}>{body.slice(last, m.index)}</span>);
    out.push(<strong key={'h' + k} className="summary-hl">{m[0]}</strong>);
    k++;
    last = m.index + m[0].length;
  }
  if (last < body.length) out.push(<span key={'t' + k}>{body.slice(last)}</span>);
  return <>{lead}{out.length ? out : body}</>;
}

function SummaryBlock({ title, items, ordered }: { title: string; items: string[]; ordered?: boolean }) {
  if (!items?.length) return null;
  return <div className="panel padded summary-block">
    <h3 className="summary-block-title">{title}</h3>
    <ul className={`summary-list ${ordered ? 'is-ordered' : ''}`}>
      {items.map((p, i) => <li key={i} className="summary-point">
        <span className={`summary-marker ${ordered ? 'is-number' : 'is-dot'}`} aria-hidden="true">{ordered ? i + 1 : ''}</span>
        <span className="summary-point-text">{renderSummaryText(p)}</span>
      </li>)}
    </ul>
  </div>;
}

export function ReportsPage({ user }: { user: Member }) {
  const [trainings, setTrainings] = useState<Training[]>([]), [tid, setTid] = useState(''), [report, setReport] = useState<any>(null), [loading, setLoading] = useState(false), [error, setError] = useState(''), [pre, setPre] = useState(''), [post, setPost] = useState('');
  const [summary, setSummary] = useState<any>(null), [sLoading, setSLoading] = useState(false), [sError, setSError] = useState(''), [sNotice, setSNotice] = useState('');
  const [qcNote, setQcNote] = useState(''), [qcBusy, setQcBusy] = useState(false);
  const isReviewer = user.role === 'admin' || user.role === 'pimpinan';
  const canRequestQc = user.role !== 'pimpinan';

  useEffect(() => { api('trainings/options').then(d => { setTrainings(d.trainings); const selected = new URLSearchParams(window.location.search).get('kegiatan'); if (selected && d.trainings.some((t: Training) => t.id === selected)) setTid(selected); else if (d.trainings.length === 1) setTid(d.trainings[0].id); }).catch(e => setError(message(e))); }, []);
  const load = useCallback(async () => { if (!tid) { setReport(null); setSummary(null); setSError(''); setSNotice(''); return; } setLoading(true); setError(''); try { setReport(await api('trainings/' + tid + '/report?pre=' + encodeURIComponent(pre) + '&post=' + encodeURIComponent(post))); } catch (e) { setError(message(e)); } finally { setLoading(false); } }, [tid, pre, post]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setSummary(null); setSError(''); setSNotice(''); }, [tid, pre, post]);

  async function buildSummary(force = false) {
    if (!tid) return;
    setSLoading(true); setSError('');
    try {
      const r = await api('trainings/' + tid + '/summary?pre=' + encodeURIComponent(pre) + '&post=' + encodeURIComponent(post), 'POST', { force });
      setSummary(r); setSNotice(r.notice || '');
      toast.success(force ? 'Ringkasan berhasil dibuat ulang.' : 'Ringkasan siap ditinjau.');
    } catch (e) { setSError(message(e)); }
    finally { setSLoading(false); }
  }

  async function submitQc() {
    if (!tid) return;
    setQcBusy(true);
    try { await api('trainings/' + tid + '/qc/submit', 'POST', {}); await load(); toast.success('Laporan diajukan untuk QC pimpinan.'); }
    catch (e) { toast.error(message(e)); }
    finally { setQcBusy(false); }
  }

  async function decideQc(decision: 'approved' | 'rejected') {
    if (!tid) return;
    if (decision === 'rejected' && qcNote.trim().length < 5) { toast.error('Catatan penolakan minimal 5 karakter.'); return; }
    setQcBusy(true);
    try { await api('trainings/' + tid + '/qc', 'POST', { decision, note: qcNote.trim() }); setQcNote(''); await load(); toast.success(decision === 'approved' ? 'QC laporan disetujui.' : 'QC laporan dikembalikan.'); }
    catch (e) { toast.error(message(e)); }
    finally { setQcBusy(false); }
  }

  function copySummary() {
    if (!summary) return;
    const r = summary;
    const lines: string[] = [];
    lines.push('RINGKASAN LAPORAN KEGIATAN');
    lines.push(`${r.training.name} (${r.training.program})`);
    lines.push(`Periode: ${formatDate(r.training.start_date)}${r.training.end_date ? ' - ' + formatDate(r.training.end_date) : ''}${r.training.location ? ' | Lokasi: ' + r.training.location : ''}`);
    lines.push('');
    lines.push('Catatan data dan metode:');
    lines.push(`- Sumber data: respons formulir kegiatan (${r.metrics.total_responses} respons dari ${r.metrics.form_count} formulir).`);
    if (r.metrics.total_excluded) lines.push(`- ${r.metrics.total_excluded} respons dikecualikan dari analisis.`);
    (r.summary.method_notes || []).forEach((n: string) => lines.push('- ' + n));
    lines.push('');
    lines.push('Ringkasan eksekutif:');
    (r.summary.executive_summary || []).forEach((n: string, i: number) => lines.push(`${i + 1}. ${n}`));
    lines.push('');
    lines.push('Temuan utama:');
    (r.summary.key_findings || []).forEach((n: string) => lines.push('- ' + n));
    (r.summary.text_questions || []).forEach((q: any) => {
      if (!q.themes?.length) return;
      lines.push('');
      lines.push(`Temuan jawaban isian: ${q.question_label} (n = ${q.answered})`);
      q.themes.forEach((t: any) => {
        lines.push(`- ${t.name}: ${t.count} (${fmtPct(t.percent)})`);
        if (t.representative_quote) lines.push(`  Kutipan perwakilan: "${t.representative_quote}" — Peserta`);
      });
    });
    lines.push('');
    lines.push('Saran dan rekomendasi:');
    (r.summary.recommendations || []).forEach((n: string) => lines.push('- ' + n));
    lines.push('');
    lines.push('Catatan: Ringkasan ini dibuat otomatis dan perlu ditinjau sebelum digunakan.');
    navigator.clipboard.writeText(lines.join('\n')).then(() => toast.success('Ringkasan disalin.')).catch(() => toast.error('Gagal menyalin ringkasan.'));
  }

  const pair = report?.pairing;
  const totalResponses = report ? report.forms.reduce((s: number, f: any) => s + f.n, 0) : 0;
  const totalExcluded = report ? report.forms.reduce((s: number, f: any) => s + (f.excluded || 0), 0) : 0;
  const textQuestions = report ? report.forms.flatMap((f: any) => f.questions.filter((q: any) => isTextType(q.type)).map((q: any) => ({ ...q, formTitle: f.title, formId: f.id }))) : [];
  const qc = report?.qc ?? { status: 'not_requested', note: '', requested_by_name: '', reviewed_by_name: '' };
  const qcLabel = qc.status === 'approved' ? 'Disetujui' : qc.status === 'rejected' ? 'Ditolak' : qc.status === 'pending' ? 'Menunggu QC' : 'Belum diajukan';
  const qcClass = qc.status === 'approved' ? 'published' : qc.status === 'rejected' ? 'rejected' : qc.status === 'pending' ? 'pending' : 'closed';

  return <>
    <div className="no-print">
      <PageHead title="Laporan dan analisis">
        <Action variant="outline" disabled={!report || sLoading} onClick={() => buildSummary(false)}><Sparkles size={16}/> {sLoading ? 'Membuat ringkasan...' : 'Buat ringkasan AI'}</Action>
        <Action variant="outline" disabled={!report} onClick={() => window.print()}><Printer size={16}/> Cetak / Simpan PDF</Action>
      </PageHead>
      {!tid ? (trainings.length > 0 ? <section className="panel padded project-panel"><span className="eyebrow">DAFTAR KEGIATAN</span><div className="project-grid">{trainings.map(t => <button key={t.id} type="button" className="project-card" onClick={() => { setTid(t.id); setPre(''); setPost(''); }}><span className="project-thumb">{t.banner ? <img className="project-thumb-banner" src={'/api/trainings/' + t.id + '/banner'} alt={t.name}/> : <Folder size={26}/>}</span><span className="project-name">{t.name}</span><span className="project-program">{t.program}</span><span className="project-date">{formatDate(t.start_date)}</span></button>)}</div></section> : null) : <>
        <button className="back-link" onClick={() => { setTid(''); setPre(''); setPost(''); setSummary(null); }}><ArrowLeft size={15}/> Kembali ke daftar kegiatan</button>
        {report && <div className="report-filters panel"><Field label="Formulir pre-test"><Pick value={pre || pair?.pre_id || ''} onChange={setPre} options={[["", 'Otomatis'], ...report.forms.filter((f: any) => f.type === 'pretest').map((f: any) => [f.id, f.title + ' - v' + f.version])]} label="Pilih pre-test"/></Field><Field label="Formulir post-test"><Pick value={post || pair?.post_id || ''} onChange={setPost} options={[["", 'Otomatis'], ...report.forms.filter((f: any) => f.type === 'posttest').map((f: any) => [f.id, f.title + ' - v' + f.version])]} label="Pilih post-test"/></Field></div>}
      </>}
    </div>
    {error ? <p className="error-box">{error}</p> : loading ? null : !report && trainings.length === 0 ? <div className="panel"><Blank icon={BarChart3} title="Belum ada kegiatan" text=""/></div> : report ? <div className="report-document">
      {report.training.banner && <img className="report-banner" src={'/api/trainings/' + report.training.id + '/banner'} alt={'Banner ' + report.training.name}/>}
      <header className="report-title"><div><span className="eyebrow">RESEARCH & PUBLICATION</span><h2>{report.training.name}</h2><p>{report.training.program} | {formatDate(report.training.start_date)}{report.training.end_date ? ' - ' + formatDate(report.training.end_date) : ''} | {report.training.location || '-'}</p></div><img src="/images/logo-hrp.jpg" alt="Research & Publication"/></header>

      <section className="panel padded no-print"><div className="section-heading" style={{alignItems:'flex-start',gap:12,flexWrap:'wrap'}}><div><span className="eyebrow">QUALITY CONTROL</span><h2>QC laporan</h2><p className="muted">Status QC hanya penanda. Laporan dan ekspor tetap tersedia meski QC belum disetujui.</p></div><span className={'status status-' + qcClass}>{qcLabel}</span></div>{qc.status === 'rejected' && qc.note && <p className="notice" style={{marginTop:12}}>Catatan QC: {qc.note}</p>}{qc.status === 'approved' && <p className="field-hint" style={{marginTop:10}}>Disetujui{qc.reviewed_by_name ? ' oleh ' + qc.reviewed_by_name : ''}.</p>}{qc.status === 'pending' && <p className="field-hint" style={{marginTop:10}}>Menunggu tinjauan QC{qc.requested_by_name ? ' dari ' + qc.requested_by_name : ''}.</p>}{isReviewer && qc.status === 'pending' && <div className="stack" style={{marginTop:14}}><Field label="Catatan QC" hint="Wajib diisi bila menolak; minimal 5 karakter."><Textarea rows={3} value={qcNote} onChange={e => setQcNote(e.target.value)}/></Field><div className="dialog-actions"><Action busy={qcBusy} onClick={() => decideQc('approved')}>Setujui QC</Action><Action variant="destructive" busy={qcBusy} onClick={() => decideQc('rejected')}>Tolak QC</Action></div></div>}{canRequestQc && qc.status !== 'pending' && <div style={{marginTop:14}}><Action variant="outline" busy={qcBusy} onClick={submitQc}>Ajukan QC laporan</Action></div>}</section>

      <section className="panel padded"><span className="eyebrow">CATATAN DATA DAN METODE</span><h2>Ringkasan data laporan</h2>
        <p>Sumber data: respons formulir kegiatan. Analisis ini merangkum {totalResponses} respons dari {report.forms.length} formulir pada periode laporan ini{report.training.location ? `, lokasi ${report.training.location}` : ''}.</p>
        <p>Jawaban pilihan ganda dengan opsi lebih dari satu dihitung per opsi, sehingga total persentase dapat melebihi 100%. Persentase dihitung dari jumlah peserta yang menjawab pertanyaan terkait.</p>
        {totalExcluded > 0 && <p>{totalExcluded} respons dikecualikan dari analisis dan tidak dihitung dalam ringkasan.</p>}
        {!report.forms.length && <p>Belum ada formulir pada kegiatan ini, sehingga ringkasan temuan belum dapat dibuat.</p>}
      </section>

      <div className="stats-grid report-stats">{[['Formulir', report.forms.length, ClipboardList], ['Respons dianalisis', totalResponses, FileCheck2], ['Pertanyaan isian', textQuestions.length, BarChart3], ['Pasangan pre/post', pair?.n || 0, Users]].map(([label, value, Icon]: any) => <article className="stat-card" key={label}><div className="stat-top"><span>{label}</span><Icon size={18}/></div><div className={'stat-value ' + (typeof value === 'string' ? 'stat-text' : '')}>{value}</div></article>)}</div>

      <section className="panel padded">
        <div className="section-heading" style={{alignItems:'flex-start', gap:12, flexWrap:'wrap'}}>
          <div><span className="eyebrow">RINGKASAN OTOMATIS</span><h2>Ringkasan eksekutif (draft)</h2><p className="muted">Ringkasan ini dibuat otomatis dan perlu ditinjau sebelum digunakan.</p></div>
          <div className="no-print" style={{display:'flex', gap:8, flexWrap:'wrap'}}>
            <Action variant="outline" disabled={sLoading || !report} onClick={() => buildSummary(false)}><Sparkles size={16}/> {sLoading ? 'Membuat ringkasan...' : (summary ? 'Perbarui ringkasan' : 'Buat ringkasan AI')}</Action>
            {summary && <Action variant="outline" disabled={sLoading} onClick={() => buildSummary(true)}><RefreshCw size={16}/> Buat ulang</Action>}
            {summary && <Action variant="outline" onClick={copySummary}><Copy size={16}/> Salin semua poin</Action>}
          </div>
        </div>
        {sNotice && <p className="notice" style={{marginTop:12}}>{sNotice}</p>}
        {sError && <p className="error-box" style={{marginTop:12}}>{sError}</p>}
        {!summary && !sLoading && <p className="field-hint" style={{marginTop:10}}>Tekan "Buat ringkasan AI" untuk membuat poin ringkasan yang bisa disalin ke Canva. Ringkasan akan menampilkan temuan utama, tema jawaban isian, dan saran tindak lanjut.</p>}
        {sLoading && <p className="muted" style={{marginTop:10}}>Sedang menyiapkan ringkasan. Mohon tunggu sebentar...</p>}
        {summary && <div className="summary-blocks" style={{marginTop:14}}>
          <SummaryBlock title="Ringkasan eksekutif" items={summary.summary.executive_summary || []} ordered />
          <SummaryBlock title="Temuan utama" items={summary.summary.key_findings || []} />
          <SummaryBlock title="Saran dan rekomendasi" items={summary.summary.recommendations || []} />
          <SummaryBlock title="Catatan data dan metode" items={summary.summary.method_notes || []} />
        </div>}
      </section>

      {summary?.summary?.text_questions?.some((q: any) => q.themes?.length) && <section className="panel padded">
        <span className="eyebrow">JAWABAN ISIAN (DIKUANTITATIFKAN)</span><h2>Tema jawaban peserta</h2>
        <p className="muted">Jawaban isian dikelompokkan menjadi tema. Persentase dihitung dari jumlah peserta yang menjawab pertanyaan terkait. Kutipan ditampilkan secara anonim.</p>
        <div className="form-report-list" style={{marginTop:14}}>
          {summary.summary.text_questions.filter((q: any) => q.themes?.length).map((q: any) => <article key={q.question_id} className="form-report panel padded">
            <h3>{q.question_label}</h3>
            <p className="muted" style={{marginBottom:10}}>n = {q.answered} peserta menjawab. Pengelompokan tema dibuat otomatis dan perlu ditinjau.</p>
            <div className="pair-chart" style={{height: Math.max(180, q.themes.length * 44)}}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={q.themes.map((t: any) => ({ name: t.name, jumlah: t.count }))} layout="vertical" margin={{ left: 10, right: 20, top: 5, bottom: 5 }}>
                  <CartesianGrid horizontal={false} stroke="#edf0f5"/>
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false}/>
                  <YAxis type="category" dataKey="name" width={180} axisLine={false} tickLine={false}/>
                  <Tooltip />
                  <Bar dataKey="jumlah" name="Jumlah jawaban" fill="#1c507f" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="stack" style={{marginTop:12}}>
              {q.themes.map((t: any, i: number) => <div key={i} className="individual-answer"><h4>{t.name} — {t.count} ({fmtPct(t.percent)})</h4>{t.note && <p>{t.note}</p>}{t.representative_quote && <p className="muted" style={{marginTop:4}}>“{t.representative_quote}” — Peserta</p>}</div>)}
            </div>
          </article>)}
        </div>
      </section>}

      {pair && pair.pre_mean !== null && pair.post_mean !== null && <section className="panel padded pair-panel"><div><span className="eyebrow">HASIL BELAJAR (OPSIONAL)</span><h2>Perbandingan pre-test dan post-test</h2><p>Bagian ini hanya ditampilkan bila ada pasangan pre-test dan post-test yang valid. Skor 0-100 dari pasangan respons yang valid.</p>{pair.n > 0 ? <div className="pair-values"><div><span>Rata-rata pre-test</span><h3>{pair.pre_mean}</h3></div><div><span>Rata-rata post-test</span><h3>{pair.post_mean}</h3></div></div> : <><p className="notice">Belum ada pasangan respons yang bisa dihitung</p><p className="field-hint">Periksa pertanyaan pencocokan dan kunci jawaban.</p></>}<p className="field-hint">{pair.n} pasangan valid. {pair.unmatched_pre} pre-test dan {pair.unmatched_post} post-test belum berpasangan.</p></div>{pair.n > 0 && <div className="pair-chart" role="img" aria-label={`Rata-rata pre-test ${pair.pre_mean}, post-test ${pair.post_mean} dari ${pair.n} pasangan`}><ResponsiveContainer width="100%" height={240}><BarChart data={[{ name: 'Pre-test', score: pair.pre_mean }, { name: 'Post-test', score: pair.post_mean }]} barSize={65}><CartesianGrid vertical={false} stroke="#edf0f5"/><XAxis dataKey="name" axisLine={false} tickLine={false}/><YAxis domain={[0, 100]} axisLine={false} tickLine={false}/><Tooltip /><Bar dataKey="score" name="Skor rata-rata" fill="#1c507f" radius={[8, 8, 0, 0]}/></BarChart></ResponsiveContainer></div>}</section>}

      {!report.forms.length && <Blank title="Belum ada formulir" text="" icon={ClipboardList}/>}
      <div className="form-report-list">{report.forms.map((f: any) => <section key={f.id} className="form-report"><div className="section-heading"><div><span className="eyebrow">FORMULIR - VERSI {f.version}</span><h2>{f.title}</h2><p className="muted">{f.n} respons dianalisis{f.excluded ? ' - ' + f.excluded + ' dikecualikan' : ''}{f.score_mean !== null ? ' - Rata-rata skor ' + fmtPct(f.score_mean) : ''}</p></div><Link className="text-link no-print" href={'/formulir/' + f.id + '/respons'}>Lihat respons <ChevronRight size={15}/></Link></div>{!f.n ? <div className="panel"><Blank title="Belum ada respons untuk dianalisis" text="" icon={BarChart3}/></div> : <div className="question-stats-grid">{f.questions.map((q: any) => <article className="panel padded question-stat" key={q.id}><h3>{q.label}</h3><p>{q.answered} menjawab - {q.missing} kosong{q.mean !== null ? ' - Rata-rata ' + q.mean : ''}{q.answered ? ` (n = ${q.answered})` : ''}</p>{q.distribution.length ? <div className="distribution-bars">{q.distribution.map((d: any) => <div key={d.option}><div><span>{d.option}</span><span>{d.count} ({fmtPct(pct(d.count, q.answered))})</span></div><div className="bar-track"><span style={{ width: (q.answered ? d.count / q.answered * 100 : 0) + '%' }}/></div></div>)}</div> : <p className="text-summary">{q.type === 'number' ? 'Rata-rata dihitung dari jawaban angka yang terisi.' : isTextType(q.type) ? 'Jawaban isian diringkas pada bagian "Tema jawaban peserta" (jika ringkasan otomatis dibuat).' : 'Jawaban lengkap di halaman respons.'}</p>}{q.type === 'multiple_choice' && <p className="field-hint">Peserta dapat memilih lebih dari satu opsi. Total persentase dapat melebihi 100%.</p>}</article>)}</div>}</section>)}</div>

      <div className="report-method"><h3>Catatan laporan</h3><p>Persentase dihitung dari peserta yang menjawab. Respons yang dikecualikan atau lewat masa simpan tidak dihitung.</p><p>Ringkasan otomatis bersifat bantuan analisis awal dan perlu ditinjau oleh tim sebelum dibagikan. Bagian pre/post-test hanya ditampilkan bila datanya tersedia dan tidak membuktikan hubungan sebab-akibat secara otomatis.</p><p>Data per {new Date(report.generated_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}, {new Date(report.generated_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}.</p></div>
    </div> : null}</>;
}

function fmtAnswer(value: any) { return Array.isArray(value) ? value.map(v => String(v).replace('__other__:', 'Lainnya: ')).join(', ') : String(value ?? '').replace('__other__:', 'Lainnya: '); }
function isEmptyAnswer(value: any) { return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0); }

export function ResponsesPage({ id, user }: { id: string; user: Member; }) {
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState<any>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('summary');
  const [index, setIndex] = useState(0);
  const [review, setReview] = useState<any>(null);
  const [reason, setReason] = useState('');
  const gate = useGate();

  const load = useCallback(async () => {
    try {
      const [d, f] = await Promise.all([api('forms/' + id + '/responses'), api('forms/' + id)]);
      setData(d);
      setForm(f.form);
      setError('');
    } catch (e) { setError(message(e)); }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function exportCsv() {
    try {
      await gate.sensitive(async () => {
        const r = await fetch('/api/forms/' + id + '/export', { method: 'POST', credentials: 'same-origin', headers: { 'X-Hrportal-Request': '1', 'Content-Type': 'application/json' }, body: '{}' });
        if (!r.ok) { const d = await r.json(); throw new ApiError(r.status, d.error); }
        downloadBlob(await r.blob(), 'respons-hrp-insight.csv');
        toast.success('CSV diunduh.');
      });
    } catch (e) { toast.error(message(e)); }
  }

  if (error) return <Blank title="Respons belum dapat dibuka" text={error} />;
  if (!data || !form) return null;

  const qs: Question[] = data.questions.filter((q: Question) => !['section', 'pagebreak'].includes(q.type));
  const all = data.responses as any[];
  const filtered = all.filter((r: any) => JSON.stringify(r.answers).toLowerCase().includes(query.toLowerCase()) || String(r.receipt || '').toLowerCase().includes(query.toLowerCase()));
  const current = filtered[Math.min(index, Math.max(0, filtered.length - 1))];

  const summaryFor = (q: Question) => {
    const counts = new Map<string, number>();
    let answered = 0; let numericSum = 0; const texts: string[] = [];
    for (const r of all) {
      if (r.excluded) continue;
      const value = r.answers?.[q.id];
      if (isEmptyAnswer(value)) continue;
      answered++;
      if (q.type === 'likert' || q.type === 'number') numericSum += Number(value);
      if (isTextType(q.type)) { const t = fmtAnswer(value).trim(); if (t) texts.push(t); }
      const items = Array.isArray(value) ? value : [value];
      for (const item of items) {
        const text = String(item).startsWith('__other__:') ? 'Lainnya' : String(item);
        counts.set(text, (counts.get(text) ?? 0) + 1);
      }
    }
    const options = q.type === 'yes_no' ? ['Ya', 'Tidak'] : q.type === 'likert' ? Array.from({ length: q.scale }, (_, i) => String(i + 1)) : (q.options || []);
    const rows = options.map(option => ({ option, count: counts.get(option) ?? 0 }));
    if (q.allowOther && counts.get('Lainnya')) rows.push({ option: 'Lainnya', count: counts.get('Lainnya') ?? 0 });
    for (const [k, v] of counts) if (!rows.find(r => r.option === k)) rows.push({ option: k, count: v });
    return { answered, rows, mean: (q.type === 'likert' || q.type === 'number') ? (answered ? Math.round((numericSum / answered) * 100) / 100 : null) : null, texts };
  };

  return <>
    <Link href={'/formulir/' + id} className="back-link"><ArrowLeft size={15}/> Kembali ke formulir</Link>
    <PageHead title={form.title} text={`${all.length} respons`}>{user.role !== 'pimpinan' && <Action variant="outline" onClick={exportCsv} disabled={!all.length}><Download size={16}/> Unduh CSV</Action>}</PageHead>

    <Tabs value={tab} onValueChange={(v: string) => { setTab(v); setIndex(0); }} className="content-tabs">
      <TabsList variant="line"><TabsTrigger value="summary">Ringkasan</TabsTrigger><TabsTrigger value="individual">Individual <span className="count-badge">{filtered.length}</span></TabsTrigger></TabsList>

      <TabsContent value="summary">
        {!all.length ? <div className="panel"><Blank icon={ClipboardList} title="Belum ada respons" text="Respons akan muncul di sini setelah peserta mengisi formulir." /></div> :
        <div className="form-report-list">{qs.map((q, i) => {
          const s = summaryFor(q);
          return <section key={q.id} className="panel padded question-stat">
            <span className="eyebrow">PERTANYAAN {i + 1}</span>
            <h3><RichLabel question={q} /></h3>
            <p className="muted" style={{marginTop:8}}>{s.answered} jawaban{s.mean !== null ? ` · Rata-rata ${s.mean}` : ''}</p>
            {s.rows.some(r => r.count > 0) && <div className="distribution-bars" style={{marginTop:18}}>
              {s.rows.filter(r => r.count > 0).map(r => <div key={r.option}><div><span>{r.option}</span><span>{r.count} ({fmtPct(pct(r.count, s.answered || all.length))})</span></div><div className="bar-track"><span style={{ width: ((s.answered ? r.count / s.answered : 0) * 100) + '%' }} /></div></div>)}
            </div>}
            {isTextType(q.type) && <div className="stack" style={{marginTop:16}}>
              {s.texts.length ? s.texts.slice(0, 8).map((t, idx) => <div key={idx} className="individual-answer" style={{padding:'12px 0'}}><p style={{margin:0}}>{t}</p></div>) : <p className="muted">Belum ada jawaban teks.</p>}
              {s.texts.length > 8 && <p className="field-hint">Menampilkan 8 dari {s.texts.length} jawaban. {user.role !== 'pimpinan' ? 'Unduh CSV untuk melihat semuanya.' : 'Staf HRP dapat mengunduh CSV untuk melihat semuanya.'}</p>}
            </div>}
            {!s.rows.some(r => r.count > 0) && !isTextType(q.type) && <p className="muted" style={{marginTop:12}}>Belum ada jawaban.</p>}
          </section>;
        })}</div>}
      </TabsContent>

      <TabsContent value="individual">
        <section className="panel">
          <div className="filter-bar"><div className="search-field"><Search size={17}/><Input value={query} onChange={e => { setQuery(e.target.value); setIndex(0); }} aria-label="Cari respons"/></div><span className="filter-count">{filtered.length ? `${Math.min(index + 1, filtered.length)} dari ${filtered.length}` : '0 respons'}</span></div>
          {!current ? <Blank icon={ClipboardList} title="Belum ada respons yang cocok" text="" /> : <div className="padded stack">
            <div className="response-meta" style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
              <span>Kode bukti: <span className="mono">{current.receipt}</span></span>
              <span>{new Date(current.submitted_at).toLocaleString('id-ID')} · {current.excluded ? 'Dikecualikan dari analisis' : 'Disertakan dalam analisis'}</span>
            </div>
            {qs.map((q, i) => <div key={q.id} className="individual-answer">
              <h3 style={{marginBottom:6}}><span className="muted" style={{fontWeight:500}}>{i + 1}. </span><RichLabel question={q} /></h3>
              <p>{fmtAnswer(current.answers?.[q.id]) || <span className="muted">Tidak diisi</span>}</p>
            </div>)}
            {current.exclusion_reason && <p className="notice">Alasan tinjauan: {current.exclusion_reason}</p>}
            <div className="dialog-actions">
              <Action variant="outline" onClick={() => { setReview(current); setReason(''); }}>{current.excluded ? <RotateCcw size={16}/> : <FilterX size={16}/>} {current.excluded ? 'Sertakan kembali' : 'Kecualikan dari analisis'}</Action>
              {user.role === 'admin' && <Action variant="destructive" onClick={() => gate.confirm('Hapus respons ini?', 'Respons dihapus permanen. Gunakan pengecualian bila hanya ingin mengeluarkannya dari analisis.', () => gate.sensitive(async () => { await api('forms/' + id + '/responses/' + current.id, 'DELETE'); await load(); toast.success('Respons dihapus.'); }))}><Trash2 size={16}/> Hapus</Action>}
            </div>
          </div>}
          <div className="table-footer"><span>Respons {filtered.length ? Math.min(index + 1, filtered.length) : 0} dari {filtered.length}</span><div><Action variant="ghost" disabled={index === 0} onClick={() => setIndex(i => i - 1)}><ChevronLeft size={17}/> Sebelumnya</Action><Action variant="ghost" disabled={index + 1 >= filtered.length} onClick={() => setIndex(i => i + 1)}>Berikutnya <ChevronRight size={17}/></Action></div></div>
        </section>
      </TabsContent>
    </Tabs>

    <Modal open={!!review} onOpenChange={v => { if (!v) setReview(null); }} title={review?.excluded ? 'Sertakan kembali respons' : 'Kecualikan respons'}><form className="stack" onSubmit={async (e) => { e.preventDefault(); try { await api('forms/' + id + '/responses/' + review.id, 'PUT', { excluded: !review.excluded, reason }); setReview(null); await load(); toast.success('Keputusan disimpan.'); } catch (e) { toast.error(message(e)); } }}><Field label="Alasan keputusan"><Textarea required minLength={5} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></Field><Action>Simpan keputusan</Action></form></Modal>
  </>;
}
