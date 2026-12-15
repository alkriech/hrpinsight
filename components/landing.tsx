'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Check, ClipboardList,
  FileText, Loader2, MessagesSquare, RefreshCw, ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from './app-ui';
import { BrandMark } from './brand';
import { SkylineHero } from './skyline-hero';
import './landing.css';

type Landing = { name: string; request_url: string; feedback_url: string };
type LoadState = 'loading' | 'ready' | 'error';

function FormLink({ href, label, state, secondary = false }: {
  href: string; label: string; state: LoadState; secondary?: boolean;
}) {
  const className = `landing-button${secondary ? ' landing-button-secondary' : ''}`;
  const internal = href.startsWith('/');
  return (
    <div className="landing-form-action">
      {state === 'ready' && href ? (
        <Button asChild className={className}>
          {internal ? (
            <Link href={href}>
              {label}<ArrowRight size={18} aria-hidden="true" />
            </Link>
          ) : (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {label}<ArrowUpRight size={18} aria-hidden="true" />
              <span className="sr-only"> (buka di tab baru)</span>
            </a>
          )}
        </Button>
      ) : (
        <Button className={className} disabled>
          {state === 'loading' ? <><Loader2 size={17} className="landing-spinner" aria-hidden="true" />Memuat formulir…</> : label}
        </Button>
      )}
      <span className="landing-action-note" role="status">
        {state === 'loading' ? 'Menyiapkan tautan…' : state === 'error' ? 'Tautan gagal dimuat.' : href ? 'Tanpa akun' : 'Formulir belum dibuka.'}
      </span>
    </div>
  );
}

export default function LandingPage({ hero = 'classic' }: { hero?: 'classic' | 'skyline' } = {}) {
  const pageRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<Landing | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [attempt, setAttempt] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const skyline = hero === 'skyline';

  useEffect(() => {
    let active = true;
    setState('loading');
    api('public/landing')
      .then((result: Landing) => {
        if (active) { setData(result); setState('ready'); }
      })
      .catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    // Content stays visible if motion or IntersectionObserver is unavailable.
    let observer: IntersectionObserver | undefined;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-revealed', 'true');
            observer?.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      pageRef.current?.querySelectorAll('.landing-reveal').forEach(element => observer?.observe(element));
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, []);

  return (
    <div className="landing-page" ref={pageRef}>
      <a className="landing-skip" href="#landing-main">Lewati ke konten</a>
      <header className={`landing-header${scrolled ? ' landing-header-scrolled' : ''}`}>
        <div className="landing-container landing-header-inner">
          <BrandMark className="landing-brand" />
          <nav className="landing-nav" aria-label="Navigasi utama">
            <a href="#formulir">Formulir layanan</a><a href="#fitur">Fitur</a><a href="#workspace">Workspace</a>
          </nav>
          <Button asChild className="landing-button landing-header-login">
            <Link href="/ringkasan">Masuk<ArrowRight size={17} aria-hidden="true" /></Link>
          </Button>
        </div>
      </header>
      <main id="landing-main" tabIndex={-1}>
        <section className={`landing-hero${skyline ? ' landing-hero-skyline' : ''}`} aria-labelledby="landing-title">
          <div className="landing-container">
            {skyline ? (
              <SkylineHero />
            ) : (
              <div className="landing-hero-copy">
                <span className="landing-eyebrow">HAFECS Research &amp; Publication</span>
                <h1 id="landing-title">Aplikasi pengelolaan dan evaluasi pelatihan</h1>
                <p>HRP Insight dipakai tim HRP untuk mencatat kegiatan pelatihan, membuat formulir, dan melihat hasil evaluasi peserta. Formulir layanan dapat diisi tanpa membuat akun.</p>
                <div className="landing-hero-actions">
                  <Button asChild className="landing-button"><a href="#formulir">Buka formulir<ArrowRight size={18} aria-hidden="true" /></a></Button>
                  <Button asChild className="landing-button landing-button-secondary"><Link href="/ringkasan">Masuk ke workspace</Link></Button>
                </div>
              </div>
            )}
            <section id="formulir" className="landing-form-hub landing-reveal" aria-labelledby="services-title" aria-busy={state === 'loading'}>
              <div className="landing-hub-top">
                <span><span className="landing-status-dot" aria-hidden="true" />HRP Insight</span>
              </div>
              <div className="landing-hub-content">
                <div className="landing-hub-heading">
                  <div><span className="landing-eyebrow">Formulir layanan HRP</span><h2 id="services-title">Pilih formulir</h2></div>
                </div>
                {state === 'error' && (
                  <div className="landing-load-error">
                    <p role="alert">Formulir gagal dimuat. Coba lagi.</p>
                    <Button className="landing-button landing-button-secondary" onClick={() => setAttempt(value => value + 1)}><RefreshCw size={16} aria-hidden="true" />Coba lagi</Button>
                  </div>
                )}
                <div className="landing-service-grid">
                  <article id="pengajuan" className="landing-service landing-service-request" aria-labelledby="request-title">
                    <div className="landing-service-top"><span className="landing-icon landing-icon-blue"><CalendarDays size={24} aria-hidden="true" /></span><span>Untuk atasan</span></div>
                    <h3 id="request-title">Pengajuan kegiatan</h3>
                    <p>Ajukan pelatihan atau pengembangan tim kepada penyelenggara.</p>
                    <FormLink href={data?.request_url || '/ajukan'} label="Ajukan kegiatan" state={state} />
                  </article>
                  <article id="masukan" className="landing-service landing-service-feedback" aria-labelledby="feedback-title">
                    <div className="landing-service-top"><span className="landing-icon landing-icon-purple"><MessagesSquare size={24} aria-hidden="true" /></span><span>Untuk peserta</span></div>
                    <h3 id="feedback-title">Saran dan masukan</h3>
                    <p>Sampaikan penilaian dan saran Anda tentang pelatihan yang sudah diikuti.</p>
                    <FormLink href={data?.feedback_url || '/masukan'} label="Kirim masukan" state={state} secondary />
                  </article>
                </div>
              </div>
            </section>
            {!skyline && <div className="landing-hero-bottom"><span>Pelatihan</span><span>Survei</span><span>Asesmen</span></div>}
          </div>
        </section>
        <section id="fitur" className="landing-overview landing-section landing-container landing-reveal" aria-labelledby="overview-title">
          <div className="landing-section-intro">
            <span className="landing-eyebrow">FITUR</span>
            <h2 id="overview-title">Fitur HRP Insight</h2>
          </div>
          <div className="landing-capabilities">
            <article><ClipboardList size={26} aria-hidden="true" /><h3>Rekap kegiatan</h3><p>Data semua kegiatan ditampilkan dalam satu tabel dan dapat diedit langsung.</p></article>
            <article><BarChart3 size={26} aria-hidden="true" /><h3>Hasil evaluasi</h3><p>Respons peserta dirangkum otomatis dan dapat dijadikan laporan untuk dicetak.</p></article>
            <article><ShieldCheck size={26} aria-hidden="true" /><h3>Keamanan data</h3><p>Respons disimpan terenkripsi. Lama penyimpanan diatur oleh pengelola.</p></article>
          </div>
        </section>
        <section id="workspace" className="landing-workspace-section landing-section landing-container landing-split landing-reveal" aria-labelledby="workspace-title">
          <div className="landing-section-copy">
            <span className="landing-eyebrow">UNTUK TIM HRP</span>
            <h2 id="workspace-title">Workspace pengelola</h2>
            <p>Tim HRP masuk ke workspace untuk mencatat kegiatan, membuat formulir, dan melihat hasil evaluasi.</p>
            <ul className="landing-check-list">
              <li><Check size={17} aria-hidden="true" />Rekap kegiatan dan peserta</li>
              <li><Check size={17} aria-hidden="true" />Formulir dan data respons</li>
              <li><Check size={17} aria-hidden="true" />Laporan evaluasi siap cetak</li>
            </ul>
            <Button asChild className="landing-button"><Link href="/ringkasan">Masuk ke workspace<ArrowRight size={18} aria-hidden="true" /></Link></Button>
          </div>
          <div className="landing-workspace-visual">
            <div className="landing-workspace-card">
              <div className="landing-workspace-card-heading"><span className="landing-icon landing-icon-blue"><ClipboardList size={22} aria-hidden="true" /></span><div><span>HRP Insight</span><h3>Workspace pengelola</h3></div></div>
              <ul className="landing-module-list">
                <li><CalendarDays size={21} aria-hidden="true" /><div><strong>Rekap kegiatan</strong></div></li>
                <li><FileText size={21} aria-hidden="true" /><div><strong>Formulir dan respons</strong></div></li>
                <li><BarChart3 size={21} aria-hidden="true" /><div><strong>Laporan evaluasi</strong></div></li>
              </ul>
            </div>
          </div>
        </section>

        <section className="landing-bottom-cta landing-reveal" aria-labelledby="cta-title">
          <div className="landing-container">
            <span className="landing-eyebrow">FORMULIR LAYANAN HRP</span>
            <h2 id="cta-title">Isi formulir layanan</h2>
            <Button asChild className="landing-button"><a href="#formulir">Buka formulir<ArrowRight size={18} aria-hidden="true" /></a></Button>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-top">
            <div className="landing-footer-brand">
              <BrandMark className="landing-brand" />
              <p>Aplikasi pengelolaan dan evaluasi pelatihan HRP.</p>
              <img src="/images/logo-hrp.jpg" alt="HAFECS Research & Publication" width={125} height={60} />
            </div>
            <nav aria-label="Formulir layanan"><h2>Formulir layanan</h2><a href="#pengajuan">Pengajuan kegiatan</a><a href="#masukan">Saran dan masukan</a></nav>
            <nav aria-label="HRP Insight"><h2>HRP Insight</h2><Link href="/ringkasan">Masuk</Link></nav>
          </div>
          <div className="landing-footer-bottom"><span /><a href="#landing-main">Ke atas<ArrowUpRight size={14} aria-hidden="true" /></a></div>
        </div>
      </footer>
    </div>
  );
}
