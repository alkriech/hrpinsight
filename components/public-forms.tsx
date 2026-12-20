'use client';
/* eslint-disable @typescript-eslint/no-explicit-any -- API responses are untyped JSON from the service layer. */
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, CheckCircle2, MessagesSquare, Send } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Action, Field, api, message } from './app-ui';
import { BrandMark } from './brand';
import { REQUEST_SERVICE_TYPES, REQUEST_FIELD_MAP as F } from '@/lib/request-fields';
import './public-forms.css';

function PrivacyNote() {
  const [privacy, setPrivacy] = useState<{ notice: string; contact: string } | null>(null);
  useEffect(() => {
    let active = true;
    api('public/landing')
      .then((result: any) => { if (active) setPrivacy({ notice: result.privacy_notice ?? '', contact: result.privacy_contact ?? '' }); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);
  if (!privacy?.notice) return null;
  return (
    <aside className="public-privacy" aria-label="Pemberitahuan privasi">
      <strong>Pemberitahuan privasi</strong>
      <p>{privacy.notice}</p>
      {privacy.contact && <p>Kontak penanggung jawab privasi: {privacy.contact}</p>}
    </aside>
  );
}

function Shell({ icon: Icon, eyebrow, title, text, children }: { icon: React.ElementType; eyebrow: string; title: string; text: string; children: React.ReactNode; }) {
  return (
    <div className="public-page">
      <header className="public-topbar">
        <BrandMark />
        <Link href="/" className="public-back"><ArrowLeft size={16} aria-hidden="true" />Kembali ke beranda</Link>
      </header>
      <main className="public-main">
        <section className="public-card" aria-labelledby="public-title">
          <div className="public-intro">
            <span className="public-icon"><Icon size={24} aria-hidden="true" /></span>
            <span className="public-eyebrow">{eyebrow}</span>
            <h1 id="public-title">{title}</h1>
            <p>{text}</p>
          </div>
          {children}
          <PrivacyNote />
        </section>
        <p className="public-footnote">Data Anda hanya dipakai untuk tindak lanjut HRP dan tidak dipublikasikan.<Link href="/"> Kembali ke beranda</Link></p>
      </main>
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

export function PublicRequestPage() {
  const [form, setForm] = useState({ full_name: '', institution_origin: '', whatsapp: '', email: '', position: '', institution_name: '', general_purpose: '', specific_purpose: '', expectations: '', requested_activity: '', preferred_date: '', audience: '', participant_count: '', hrp_contact: '', signature_name: '' });
  const [services, setServices] = useState<string[]>([]);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [signature, setSignature] = useState<File | null>(null);
  const [hp, setHp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [trackingCode, setTrackingCode] = useState('');
  const [statusUrl, setStatusUrl] = useState('');
  const set = (key: keyof typeof form, value: string) => setForm(v => ({ ...v, [key]: value }));
  const toggleService = (value: string) => setServices(current => current.includes(value) ? current.filter(v => v !== value) : [...current, value]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      services.forEach(v => fd.append('service_types', v));
      if (attachment) fd.append('attachment', attachment);
      if (signature) fd.append('signature', signature);
      fd.append('hp', hp);
      const result = await api('public/request', 'POST', fd);
      setTrackingCode(String(result?.tracking_code ?? ''));
      setStatusUrl(String(result?.status_url ?? ''));
      setSent(true);
    } catch (e) { setError(message(e) || 'Pengajuan gagal dikirim, coba lagi.'); }
    finally { setBusy(false); }
  }

  return (
    <Shell icon={CalendarDays} eyebrow="Form pengajuan HRP Insight" title="Pengajuan kegiatan" text="Isi formulir ini untuk mengajukan layanan HRP. Isi email atau WhatsApp agar kami bisa menindaklanjuti.">
      {sent ? (
        <div className="public-success" role="status">
          <CheckCircle2 size={44} aria-hidden="true" />
          <h2>Pengajuan terkirim</h2>
          <p>Terima kasih. Pengajuan Anda sudah diterima tim HRP.</p>
          {trackingCode && <p className="public-tracking">Kode pelacakan: <strong>{trackingCode}</strong><span>Simpan kode ini untuk tindak lanjut.</span></p>}
          {statusUrl && <p className="public-tracking">Halaman status: <Link href={statusUrl}><strong>{statusUrl}</strong></Link><span>Simpan tautan ini. Status bisa dilihat tanpa login.</span></p>}
          <div className="public-success-actions">
            <Action variant="outline" onClick={() => { setForm({ full_name: '', institution_origin: '', whatsapp: '', email: '', position: '', institution_name: '', general_purpose: '', specific_purpose: '', expectations: '', requested_activity: '', preferred_date: '', audience: '', participant_count: '', hrp_contact: '', signature_name: '' }); setServices([]); setAttachment(null); setSignature(null); setHp(''); setSent(false); }}>Kirim lagi</Action>
            <Action asChild><Link href="/">Kembali ke beranda</Link></Action>
          </div>
        </div>
      ) : (
        <form className="public-form" onSubmit={submit}>
          <div className="form-grid">
            <Field label={`${F.full_name.label} *`}><Input required value={form.full_name} onChange={e => set('full_name', e.target.value)} maxLength={F.full_name.max} autoComplete="name" /></Field>
            <Field label={`${F.institution_origin.label} *`}><Input required value={form.institution_origin} onChange={e => set('institution_origin', e.target.value)} maxLength={F.institution_origin.max} /></Field>
            <Field label={F.whatsapp.label} hint="Isi email atau WhatsApp (minimal salah satu)."><Input value={form.whatsapp} onChange={e => set('whatsapp', e.target.value)} maxLength={F.whatsapp.max} inputMode="tel" /></Field>
            <Field label={F.email.label} hint="Isi email atau WhatsApp (minimal salah satu)."><Input type="email" value={form.email} onChange={e => set('email', e.target.value)} maxLength={F.email.max} autoComplete="email" /></Field>
            <Field label={`${F.position.label} *`}><Input required value={form.position} onChange={e => set('position', e.target.value)} maxLength={F.position.max} /></Field>
            <Field label={`${F.institution_name.label} *`}><Input required value={form.institution_name} onChange={e => set('institution_name', e.target.value)} maxLength={F.institution_name.max} /></Field>
            <Field label={`${F.requested_activity.label} *`}><Input required value={form.requested_activity} onChange={e => set('requested_activity', e.target.value)} maxLength={F.requested_activity.max} /></Field>
            <Field label={`${F.preferred_date.label} *`}><Input required type="date" min={today()} value={form.preferred_date} onChange={e => set('preferred_date', e.target.value)} /></Field>
            <Field label={`${F.audience.label} *`}><Input required value={form.audience} onChange={e => set('audience', e.target.value)} maxLength={F.audience.max} /></Field>
            <Field label={`${F.participant_count.label} *`}><Input required type="number" min={1} max={F.participant_count.max} value={form.participant_count} onChange={e => set('participant_count', e.target.value)} inputMode="numeric" /></Field>
            <Field label={F.hrp_contact.label} className="public-field-wide"><Input value={form.hrp_contact} onChange={e => set('hrp_contact', e.target.value)} maxLength={F.hrp_contact.max} /></Field>
          </div>
          <Field label={`${F.general_purpose.label} *`}><Textarea required rows={4} value={form.general_purpose} onChange={e => set('general_purpose', e.target.value)} maxLength={F.general_purpose.max} /></Field>
          <Field label={`${F.specific_purpose.label} *`}><Textarea required rows={4} value={form.specific_purpose} onChange={e => set('specific_purpose', e.target.value)} maxLength={F.specific_purpose.max} /></Field>
          <Field label={`${F.expectations.label} *`}><Textarea required rows={4} value={form.expectations} onChange={e => set('expectations', e.target.value)} maxLength={F.expectations.max} /></Field>
          <fieldset className="field public-field-wide" style={{border:0,padding:0,margin:0}}>
            <legend style={{fontWeight:600,marginBottom:8}}>Jenis layanan evaluasi *</legend>
            <div style={{display:'grid',gap:8}}>
              {REQUEST_SERVICE_TYPES.map(option => (
                <label key={option.value} style={{display:'flex',gap:10,alignItems:'flex-start'}}>
                  <input type="checkbox" checked={services.includes(option.value)} onChange={() => toggleService(option.value)} />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            <p className="field-hint">Pilih minimal satu layanan.</p>
          </fieldset>
          <div className="form-grid">
            <Field label="Lampiran (opsional)" hint="PDF/PNG/JPG/WebP, maks. 10 MB."><Input type="file" accept=".pdf,image/png,image/jpeg,image/webp" onChange={e => setAttachment(e.target.files?.[0] ?? null)} /></Field>
            <Field label="Tanda tangan (gambar) *" hint="PNG/JPG/WebP, maks. 2 MB."><Input required type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setSignature(e.target.files?.[0] ?? null)} /></Field>
            <Field label={`${F.signature_name.label} *`} className="public-field-wide"><Input required value={form.signature_name} onChange={e => set('signature_name', e.target.value)} maxLength={F.signature_name.max} /></Field>
          </div>
          <div className="public-honey" aria-hidden="true"><label>Jangan diisi<Input tabIndex={-1} autoComplete="off" value={hp} onChange={e => setHp(e.target.value)} /></label></div>
          {error && <p className="public-error" role="alert">{error}</p>}
          <div className="public-actions">
            <Action type="submit" busy={busy}>{busy ? 'Mengirim' : 'Kirim pengajuan'}<Send size={16} aria-hidden="true" /></Action>
            <span>Kolom bertanda * wajib diisi.</span>
          </div>
        </form>
      )}
    </Shell>
  );
}

export function PublicFeedbackPage() {
  const [form, setForm] = useState({ name: '', contact: '', training: '', message: '' });
  const [hp, setHp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [trackingCode, setTrackingCode] = useState('');
  const set = (key: keyof typeof form, value: string) => setForm(v => ({ ...v, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const result = await api('public/feedback', 'POST', { ...form, hp });
      setTrackingCode(String(result?.tracking_code ?? ''));
      setSent(true);
    } catch (e) { setError(message(e) || 'Masukan gagal dikirim, coba lagi.'); }
    finally { setBusy(false); }
  }

  return (
    <Shell icon={MessagesSquare} eyebrow="Untuk peserta pelatihan" title="Saran dan masukan" text="Ceritakan pengalaman pelatihan Anda atau beri saran perbaikan. Masukan Anda dipakai untuk menyusun kegiatan berikutnya.">
      {sent ? (
        <div className="public-success" role="status">
          <CheckCircle2 size={44} aria-hidden="true" />
          <h2>Masukan terkirim</h2>
          <p>Terima kasih. Masukan Anda akan ditinjau tim HRP.</p>
          {trackingCode && <p className="public-tracking">Kode pelacakan: <strong>{trackingCode}</strong><span>Simpan kode ini untuk keperluan tindak lanjut.</span></p>}
          <div className="public-success-actions">
            <Action variant="outline" onClick={() => { setForm({ name: '', contact: '', training: '', message: '' }); setSent(false); }}>Kirim lagi</Action>
            <Action asChild><Link href="/">Kembali ke beranda</Link></Action>
          </div>
        </div>
      ) : (
        <form className="public-form" onSubmit={submit} noValidate>
          <div className="form-grid">
            <Field label="Nama (opsional)"><Input value={form.name} onChange={e => set('name', e.target.value)} maxLength={120} autoComplete="name" /></Field>
            <Field label="Email atau WhatsApp (opsional)"><Input value={form.contact} onChange={e => set('contact', e.target.value)} maxLength={200} autoComplete="email" /></Field>
            <Field label="Nama pelatihan yang diikuti (opsional)" className="public-field-wide"><Input value={form.training} onChange={e => set('training', e.target.value)} maxLength={200} /></Field>
          </div>
          <Field label="Masukan Anda" hint="Pengalaman, saran, atau kendala Anda (minimal 10 karakter)."><Textarea required rows={7} value={form.message} onChange={e => set('message', e.target.value)} maxLength={3000} /></Field>
          <div className="public-honey" aria-hidden="true"><label>Jangan diisi<Input tabIndex={-1} autoComplete="off" value={hp} onChange={e => setHp(e.target.value)} /></label></div>
          {error && <p className="public-error" role="alert">{error}</p>}
          <div className="public-actions">
            <Action type="submit" busy={busy}>{busy ? 'Mengirim' : 'Kirim masukan'}<Send size={16} aria-hidden="true" /></Action>
            <span>Boleh tanpa nama. Data Anda tidak dibagikan.</span>
          </div>
        </form>
      )}
    </Shell>
  );
}
