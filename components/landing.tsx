'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, ArrowUpRight, BarChart3, CalendarDays, ClipboardList,
  Loader2, MessagesSquare, RefreshCw, ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from './app-ui';
import { BrandMark } from './brand';
import {
  AnalysisMock, FormPreview, HeroDashboard, PrivacyMock, PrivacyTileMock, RecapMock,
  WorkspaceMock,
} from './landing-mocks';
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
          {state === 'loading' ? <><Loader2 size={17} className="landing-spinner" aria-hidden="true" />Memuat…</> : label}
        </Button>
      )}
      <span className="landing-action-note" role="status">
        {state === 'loading' ? 'Memuat…' : state === 'error' ? 'Gagal dimuat.' : href ? 'Tanpa akun' : 'Belum dibuka.'}
      </span>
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
            <a href="#formulir">Formulir layanan</a><a href="#workspace">Workspace</a><a href="#privasi">Privasi</a>
          </nav>
          <Button asChild className="landing-button landing-header-login">
            <Link href="/ringkasan">Masuk<ArrowRight size={17} aria-hidden="true" /></Link>
          </Button>
        </div>
      </header>
      <main id="landing-main" tabIndex={-1}>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-container">
            <div className="landing-hero-copy landing-reveal">
              <h1 id="landing-title" className="landing-title">Kelola pelatihan, <br /><span>baca hasilnya.</span></h1>
              <div className="landing-hero-actions">
                <Button asChild className="landing-button"><a href="#formulir">Lihat formulir<ArrowRight size={18} aria-hidden="true" /></a></Button>
                <Button asChild className="landing-button landing-button-secondary"><Link href="/ringkasan">Masuk<ArrowRight size={18} aria-hidden="true" /></Link></Button>
              </div>
            </div>
            <HeroDashboard />
          </div>
        </section>

        <section id="formulir" className="landing-form-showcase landing-section landing-container landing-reveal" aria-labelledby="services-title" aria-busy={state === 'loading'}>
          <div className="landing-showcase-head">
            <div className="landing-heading-group">
              <span className="landing-section-label">Layanan formulir</span>
              <h2 id="services-title">Pilih formulir</h2>
            </div>
            <span className="landing-badge">Tanpa akun</span>
          </div>
          {state === 'error' && (
            <div className="landing-load-error">
              <span role="alert">Formulir gagal dimuat.</span>
              <Button className="landing-button landing-button-secondary" onClick={() => { setState('loading'); setAttempt(value => value + 1); }}><RefreshCw size={16} aria-hidden="true" />Coba lagi</Button>
            </div>
          )}
          <div className="landing-service-grid">
            <article id="pengajuan" className="landing-service landing-service-request" aria-labelledby="request-title">
              <div className="landing-service-top">
                <span className="landing-icon landing-icon-blue"><CalendarDays size={20} aria-hidden="true" /></span>
                <span className="landing-pill">Bagi atasan</span>
              </div>
              <h3 id="request-title">Pengajuan kegiatan</h3>
              <FormPreview kind="request" />
              <FormLink href={data?.request_url || '/ajukan'} label="Ajukan kegiatan" state={state} />
            </article>
            <article id="masukan" className="landing-service landing-service-feedback" aria-labelledby="feedback-title">
              <div className="landing-service-top">
                <span className="landing-icon landing-icon-purple"><MessagesSquare size={20} aria-hidden="true" /></span>
                <span className="landing-pill">Bagi peserta</span>
              </div>
              <h3 id="feedback-title">Saran dan masukan</h3>
              <FormPreview kind="feedback" />
              <FormLink href={data?.feedback_url || '/masukan'} label="Kirim masukan" state={state} secondary />
            </article>
          </div>
        </section>

        <section className="landing-feature-showcase landing-section landing-container landing-reveal" aria-labelledby="features-title">
          <div className="landing-heading-group">
            <span className="landing-section-label">Workspace</span>
            <h2 id="features-title">Alur kerja</h2>
          </div>
          <div className="landing-bento">
            <article className="landing-feature is-recap" aria-labelledby="recap-title">
              <div className="landing-feature-head">
                <span className="landing-feature-icon"><ClipboardList size={18} aria-hidden="true" /></span>
                <h3 id="recap-title">Rekap kegiatan</h3>
                <span className="landing-mini-tag">Contoh data</span>
              </div>
              <RecapMock />
            </article>
            <article className="landing-feature is-analysis" aria-labelledby="analysis-title">
              <div className="landing-feature-head">
                <span className="landing-feature-icon is-violet"><BarChart3 size={18} aria-hidden="true" /></span>
                <h3 id="analysis-title">Analisis respons</h3>
              </div>
              <AnalysisMock />
            </article>
            <article className="landing-feature is-privacy" aria-labelledby="feature-privacy-title">
              <div className="landing-feature-head">
                <span className="landing-feature-icon is-green"><ShieldCheck size={18} aria-hidden="true" /></span>
                <h3 id="feature-privacy-title">Privasi data</h3>
                <span className="landing-mini-tag">Contoh data</span>
              </div>
              <PrivacyTileMock />
            </article>
          </div>
        </section>

        <section id="workspace" className="landing-workspace-section landing-section landing-container landing-reveal" aria-labelledby="workspace-title">
          <div className="landing-showcase-head">
            <div className="landing-heading-group">
              <span className="landing-section-label">Untuk tim HRP</span>
              <h2 id="workspace-title">Workspace HRP</h2>
            </div>
            <Button asChild className="landing-button"><Link href="/ringkasan">Masuk<ArrowRight size={18} aria-hidden="true" /></Link></Button>
          </div>
          <WorkspaceMock />
        </section>

        <section id="privasi" className="landing-privacy-section landing-section landing-container landing-reveal" aria-labelledby="privacy-title">
          <div className="landing-heading-group">
            <span className="landing-section-label">Privasi data</span>
            <h2 id="privacy-title">Privasi dan akses</h2>
          </div>
          <div className="landing-privacy-panel"><PrivacyMock /></div>
        </section>

        <section className="landing-bottom-cta landing-reveal" aria-labelledby="cta-title">
          <div className="landing-container">
            <h2 id="cta-title">Ajukan kegiatan atau kirim masukan.</h2>
            <Button asChild className="landing-button"><a href="#formulir">Buka formulir layanan<ArrowRight size={18} aria-hidden="true" /></a></Button>
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-top">
            <div className="landing-footer-brand">
              <BrandMark className="landing-brand" />
              <img src="/images/logo-hrp.jpg" alt="HAFECS Research & Publication" width={125} height={60} />
            </div>
            <nav aria-label="Formulir layanan"><h2>Formulir layanan</h2><a href="#pengajuan">Pengajuan kegiatan</a><a href="#masukan">Saran dan masukan</a></nav>
            <nav aria-label="Workspace HRP"><h2>HRP Insight</h2><a href="#workspace">Workspace</a><a href="#privasi">Privasi data</a><Link href="/ringkasan">Masuk</Link></nav>
          </div>
          <div className="landing-footer-bottom"><span>{data?.name || 'HAFECS Research & Publication'}</span><a href="#landing-main">Kembali ke atas<ArrowUpRight size={14} aria-hidden="true" /></a></div>
        </div>
      </footer>
    </div>
  );
}
