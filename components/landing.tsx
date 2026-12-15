'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Check, ClipboardList, FileText, Loader2, MessagesSquare, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from './app-ui';
import { BrandMark } from './brand';
import { LandingHero } from './landing-hero';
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
              {label}<ArrowRight size={18} aria-hidden="true" />
            </a>
          )}
        </Button>
      ) : (
        <Button type="button" className={className} disabled aria-disabled="true">
          {state === 'loading' ? <Loader2 size={18} aria-hidden="true" className="landing-spinner" /> : <RefreshCw size={18} aria-hidden="true" />}
          {label}
        </Button>
      )}
      {state !== 'ready' && (
        <p className="landing-action-note" role="status">
          {state === 'loading' ? 'Menyiapkan tautan.' : state === 'error' ? 'Tautan gagal dimuat.' : href ? 'Tautan sedang disiapkan.' : 'Tautan belum tersedia.'}
        </p>
      )}
    </div>
  );
}

export default function LandingPage() {
  const pageRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<Landing | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [attempt, setAttempt] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let active = true;
    setState('loading');
    api('public/landing')
      .then((result: Landing) => {
        if (active) { setData(result); setState('ready'); }
      })
      .catch((error) => { if (active) { console.error('Landing load failed:', error); setState('error'); } });
    return () => { active = false; };
  }, [attempt]);

  useEffect(() => {
    const handle = () => setScrolled(window.scrollY > 10);
    handle();
    window.addEventListener('scroll', handle, { passive: true });
    return () => window.removeEventListener('scroll', handle);
  }, []);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nodes = Array.from(page.querySelectorAll<HTMLElement>('.landing-reveal'));
    if (reduce) { nodes.forEach(node => { node.dataset.revealed = 'true'; }); return; }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { (entry.target as HTMLElement).dataset.revealed = 'true'; observer.unobserve(entry.target); }
      });
    }, { threshold: 0.16 });
    nodes.forEach(node => observer.observe(node));
    return () => observer.disconnect();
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
        <section className="landing-hero landing-hero-archive" aria-labelledby="landing-title">
          <div className="landing-container">
            <LandingHero />
            <section id="formulir" className="landing-form-hub landing-reveal" aria-labelledby="services-title" aria-busy={state === 'loading'}>
              <div className="landing-hub-top">
                <span className="landing-hub-id"><span className="landing-status-dot" aria-hidden="true" />02 / FORMULIR LAYANAN</span>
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
                    <div className="landing-service-top"><span className="landing-icon landing-icon-blue"><MessagesSquare size={24} aria-hidden="true" /></span><span>Untuk peserta</span></div>
                    <h3 id="feedback-title">Saran dan masukan</h3>
                    <p>Sampaikan penilaian dan saran Anda tentang pelatihan yang sudah diikuti.</p>
                    <FormLink href={data?.feedback_url || '/masukan'} label="Kirim masukan" state={state} secondary />
                  </article>
                </div>
              </div>
            </section>
          </div>
        </section>

        <section id="fitur" className="landing-overview landing-section landing-container landing-reveal archive-section" aria-labelledby="overview-title">
          <div className="archive-section-head">
            <span className="archive-section-no" aria-hidden="true">03</span>
            <div className="landing-section-intro">
              <span className="landing-eyebrow">FITUR</span>
              <h2 id="overview-title">Fitur HRP Insight</h2>
            </div>
          </div>
          <div className="landing-capabilities">
            <article><div className="archive-cap-index"><ClipboardList size={24} aria-hidden="true" /><span aria-hidden="true">01</span></div><h3>Rekap kegiatan</h3><p>Data semua kegiatan ditampilkan dalam satu tabel dan dapat diedit langsung.</p></article>
            <article><div className="archive-cap-index"><BarChart3 size={24} aria-hidden="true" /><span aria-hidden="true">02</span></div><h3>Hasil evaluasi</h3><p>Respons peserta dirangkum otomatis dan dapat dijadikan laporan untuk dicetak.</p></article>
            <article><div className="archive-cap-index"><ShieldCheck size={24} aria-hidden="true" /><span aria-hidden="true">03</span></div><h3>Keamanan data</h3><p>Respons disimpan terenkripsi. Lama penyimpanan diatur oleh pengelola.</p></article>
          </div>
        </section>

        <section id="workspace" className="landing-workspace-section landing-section landing-container landing-split landing-reveal archive-section" aria-labelledby="workspace-title">
          <div className="landing-section-copy">
            <div className="archive-inline-no"><span aria-hidden="true">04</span><span className="landing-eyebrow">UNTUK TIM HRP</span></div>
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
              <div className="landing-workspace-card-heading"><span className="landing-icon landing-icon-blue"><ClipboardList size={22} aria-hidden="true" /></span><div><span className="archive-card-kicker">HRP Insight</span><h3>Workspace pengelola</h3></div></div>
              <ul className="landing-module-list">
                <li><CalendarDays size={21} aria-hidden="true" /><div><strong>Rekap kegiatan</strong></div></li>
                <li><FileText size={21} aria-hidden="true" /><div><strong>Formulir dan respons</strong></div></li>
                <li><BarChart3 size={21} aria-hidden="true" /><div><strong>Laporan evaluasi</strong></div></li>
              </ul>
            </div>
          </div>
        </section>

        <section className="landing-bottom-cta landing-reveal" aria-labelledby="cta-title">
          <div className="landing-container archive-cta-inner">
            <span className="archive-section-no archive-section-no-light" aria-hidden="true">05</span>
            <span className="landing-eyebrow">FORMULIR LAYANAN HRP</span>
            <h2 id="cta-title">Isi formulir layanan</h2>
            <Button asChild className="landing-button landing-button-light"><a href="#formulir">Buka formulir<ArrowRight size={18} aria-hidden="true" /></a></Button>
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
