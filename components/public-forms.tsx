'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, CheckCircle2, MessagesSquare, Send } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Action, Field, api, message } from './app-ui';
import { BrandMark } from './brand';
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

function Shell({ icon: Icon, eyebrow, title, text, children }: {
  icon: React.ElementType;
  eyebrow: string;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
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
        <p className="public-footnote">
          Data Anda hanya dipakai untuk tindak lanjut HRP dan tidak dipublikasikan.
          <Link href="/"> Kembali ke beranda</Link>
        </p>
      </main>
    </div>
  );
}

function Success({ title, text, code, again }: { title: string; text: string; code: string; again: () => void }) {
  return (
    <div className="public-success" role="status">
      <CheckCircle2 size={44} aria-hidden="true" />
      <h2>{title}</h2>
      <p>{text}</p>
      {code && (
        <p className="public-tracking">
          Kode pelacakan: <strong>{code}</strong>
          <span>Simpan kode ini untuk keperluan tindak lanjut.</span>
        </p>
      )}
      <div className="public-success-actions">
        <Action variant="outline" onClick={again}>Kirim lagi</Action>
        <Action asChild><Link href="/">Kembali ke beranda</Link></Action>
      </div>
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

export function PublicRequestPage() {
  const [form, setForm] = useState({ name: '', unit: '', position: '', contact: '', topic: '', participant_count: '', preferred_date: '', reason: '' });
  const [hp, setHp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [trackingCode, setTrackingCode] = useState('');
  const set = (key: keyof typeof form, value: string) => setForm(value_ => ({ ...value_, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api('public/request', 'POST', {
        name: form.name,
        unit: form.unit,
        position: form.position,
        contact: form.contact,
        topic: form.topic,
        participant_count: form.participant_count ? Number(form.participant_count) : null,
        preferred_date: form.preferred_date,
        reason: form.reason,
        hp,
      });
      setTrackingCode(String(result?.tracking_code ?? ''));
      setSent(true);
    } catch (e) {
      setError(message(e) || 'Pengajuan gagal dikirim, coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell icon={CalendarDays} eyebrow="Untuk atasan atau perwakilan unit" title="Pengajuan kegiatan" text="Ajukan pelatihan atau pengembangan tim. Tim HRP akan menghubungi Anda lewat kontak di bawah.">
      {sent ? (
        <Success title="Pengajuan terkirim" text="Terima kasih. Tim HRP akan meninjau pengajuan ini dan menghubungi Anda." code={trackingCode} again={() => {
          setForm({ name: '', unit: '', position: '', contact: '', topic: '', participant_count: '', preferred_date: '', reason: '' });
          setSent(false);
        }} />
      ) : (
        <form className="public-form" onSubmit={submit} noValidate>
          <div className="form-grid">
            <Field label="Nama pengusul"><Input required value={form.name} onChange={e => set('name', e.target.value)} maxLength={120} autoComplete="name" /></Field>
            <Field label="Unit atau bagian"><Input value={form.unit} onChange={e => set('unit', e.target.value)} maxLength={150} autoComplete="organization" /></Field>
            <Field label="Jabatan"><Input value={form.position} onChange={e => set('position', e.target.value)} maxLength={150} autoComplete="organization-title" /></Field>
            <Field label="Email atau WhatsApp" hint="Untuk tindak lanjut."><Input required value={form.contact} onChange={e => set('contact', e.target.value)} maxLength={200} autoComplete="email" /></Field>
            <Field label="Topik kegiatan"><Input required value={form.topic} onChange={e => set('topic', e.target.value)} maxLength={200} /></Field>
            <Field label="Perkiraan jumlah peserta"><Input type="number" min={1} max={100000} value={form.participant_count} onChange={e => set('participant_count', e.target.value)} inputMode="numeric" /></Field>
            <Field label="Tanggal yang diusulkan"><Input type="date" min={today()} value={form.preferred_date} onChange={e => set('preferred_date', e.target.value)} /></Field>
          </div>
          <Field label="Kebutuhan dan alasan" hint="Tujuan, peserta, dan harapan Anda (minimal 10 karakter).">
            <Textarea required rows={6} value={form.reason} onChange={e => set('reason', e.target.value)} maxLength={3000} />
          </Field>
          <div className="public-honey" aria-hidden="true">
            <label>Jangan diisi<Input tabIndex={-1} autoComplete="off" value={hp} onChange={e => setHp(e.target.value)} /></label>
          </div>
          {error && <p className="public-error" role="alert">{error}</p>}
          <div className="public-actions">
            <Action type="submit" busy={busy}>{busy ? 'Mengirim' : 'Kirim pengajuan'}<Send size={16} aria-hidden="true" /></Action>
            <span>Kolom wajib harus diisi. Data Anda tidak dibagikan.</span>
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
  const set = (key: keyof typeof form, value: string) => setForm(value_ => ({ ...value_, [key]: value }));

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api('public/feedback', 'POST', { ...form, hp });
      setTrackingCode(String(result?.tracking_code ?? ''));
      setSent(true);
    } catch (e) {
      setError(message(e) || 'Masukan gagal dikirim, coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell icon={MessagesSquare} eyebrow="Untuk peserta pelatihan" title="Saran dan masukan" text="Ceritakan pengalaman pelatihan Anda atau beri saran perbaikan. Masukan Anda dipakai untuk menyusun kegiatan berikutnya.">
      {sent ? (
        <Success title="Masukan terkirim" text="Terima kasih. Masukan Anda akan ditinjau tim HRP." code={trackingCode} again={() => {
          setForm({ name: '', contact: '', training: '', message: '' });
          setSent(false);
        }} />
      ) : (
        <form className="public-form" onSubmit={submit} noValidate>
          <div className="form-grid">
            <Field label="Nama (opsional)"><Input value={form.name} onChange={e => set('name', e.target.value)} maxLength={120} autoComplete="name" /></Field>
            <Field label="Email atau WhatsApp (opsional)"><Input value={form.contact} onChange={e => set('contact', e.target.value)} maxLength={200} autoComplete="email" /></Field>
            <Field label="Nama pelatihan yang diikuti (opsional)" className="public-field-wide"><Input value={form.training} onChange={e => set('training', e.target.value)} maxLength={200} /></Field>
          </div>
          <Field label="Masukan Anda" hint="Pengalaman, saran, atau kendala Anda (minimal 10 karakter).">
            <Textarea required rows={7} value={form.message} onChange={e => set('message', e.target.value)} maxLength={3000} />
          </Field>
          <div className="public-honey" aria-hidden="true">
            <label>Jangan diisi<Input tabIndex={-1} autoComplete="off" value={hp} onChange={e => setHp(e.target.value)} /></label>
          </div>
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
