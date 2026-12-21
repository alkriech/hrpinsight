'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, ArrowUpRight, BarChart3, CalendarDays, Check, ClipboardList,
  FileText, Loader2, Mail, MapPin, Menu, MessagesSquare, Phone, RefreshCw, ShieldCheck, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from './app-ui';
import { BrandMark } from './brand';
import { SkylineHero } from './skyline-hero';
import { profileContent as c } from '@/content/profile';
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
          {state === 'loading' ? <><Loader2 size={17} className="landing-spinner" aria-hidden="true" />Memuat formulir...</> : label}
        </Button>
      )}
      <span className="landing-action-note" role="status">
        {state === 'loading' ? 'Menyiapkan tautan...' : state === 'error' ? 'Tautan gagal dimuat.' : href ? 'Tanpa akun' : 'Formulir belum dibuka.'}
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
  const [menuOpen, setMenuOpen] = useState(false);
  const skyline = hero === 'skyline';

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

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="landing-page" ref={pageRef}>
      <a className="landing-skip" href="#landing-main">Lewati ke konten</a>
      <header className={`landing-header${scrolled ? ' landing-header-scrolled' : ''}`}>
        <div className="landing-container landing-header-inner">
          <BrandMark className="landing-brand" />
          <button type="button" className="landing-menu-toggle" aria-expanded={menuOpen} aria-controls="landing-nav" aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'} onClick={() => setMenuOpen(v => !v)}>
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
          <nav id="landing-nav" className={`landing-nav${menuOpen ? ' is-open' : ''}`} aria-label="Navigasi utama">
            <a href="#profil" onClick={closeMenu}>Profil</a>
            <a href="#layanan" onClick={closeMenu}>Layanan</a>
            <a href="#kolaborasi" onClick={closeMenu}>Kolaborasi</a>
            <a href="#tim" onClick={closeMenu}>Tim</a>
            <a href="#formulir" onClick={closeMenu}>Formulir</a>
            <a href="#kontak" onClick={closeMenu}>Kontak</a>
            <Link href="/blog" onClick={closeMenu}>Blog</Link>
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
                <span className="landing-eyebrow">Yayasan Hasnur Centre · HRP</span>
                <h1 id="landing-title">Dari pertanyaan lapangan menjadi <em style={{ fontStyle: 'italic', color: '#4f6ef7' }}>bukti yang dipercaya.</em></h1>
                <p>HAFECS Research &amp; Publication membantu organisasi pendidikan memahami kondisi nyata, merancang intervensi yang lebih tepat, dan membaca dampaknya secara utuh.</p>
                <div className="landing-hero-actions">
                  <Button asChild className="landing-button"><a href="#formulir">Ajukan layanan<ArrowRight size={18} aria-hidden="true" /></a></Button>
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

        <section id="profil" className="landing-overview landing-section landing-container landing-reveal" aria-labelledby="overview-title">
          <div className="landing-section-intro">
            <span className="landing-eyebrow">TENTANG HRP</span>
            <h2 id="overview-title">Bukan sekadar riset. Bukan sekadar <em style={{ fontStyle: 'italic', color: '#4f6ef7' }}>publikasi.</em></h2>
            <p style={{ maxWidth: 760, marginTop: 12, color: 'var(--landing-muted)' }}>HRP adalah unit Research &amp; Publication Yayasan Hasnur Centre. Kami bekerja di titik temu antara riset, pelatihan, dan penguatan ekosistem pendidikan.</p>
          </div>
          <div className="landing-capabilities">
            <article><ClipboardList size={26} aria-hidden="true" /><h3>Baca kebutuhan nyata</h3><p>Riset dan pemetaan untuk memahami konteks sebelum merancang solusi.</p></article>
            <article><BarChart3 size={26} aria-hidden="true" /><h3>Rancang solusi yang bisa dipakai</h3><p>Rekomendasi yang bisa dikerjakan, bukan hanya laporan yang disimpan.</p></article>
            <article><ShieldCheck size={26} aria-hidden="true" /><h3>Ukur dampak dengan jujur</h3><p>Evaluasi dan asesmen untuk melihat perubahan secara utuh.</p></article>
          </div>
        </section>

        <section id="layanan" className="landing-section landing-container landing-reveal" aria-labelledby="layanan-title">
          <div className="landing-section-intro">
            <span className="landing-eyebrow">AREA LAYANAN</span>
            <h2 id="layanan-title">Dari riset sampai <em style={{ fontStyle: 'italic', color: '#4f6ef7' }}>dampak.</em></h2>
          </div>
          <div className="landing-capabilities" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
            <article><ClipboardList size={24} aria-hidden="true" /><h3>Riset &amp; Pemetaan Kebutuhan</h3><p>Survei, wawancara, dan need analysis untuk membaca kondisi nyata.</p></article>
            <article><BarChart3 size={24} aria-hidden="true" /><h3>Pelatihan &amp; Pengembangan</h3><p>Program learning yang dirancang dari kebutuhan lapangan.</p></article>
            <article><ShieldCheck size={24} aria-hidden="true" /><h3>Evaluasi &amp; Pengukuran Dampak</h3><p>Pre-post, asesmen, dan laporan yang bisa ditindaklanjuti.</p></article>
            <article><FileText size={24} aria-hidden="true" /><h3>Publikasi &amp; Diseminasi</h3><p>Ringkasan, laporan, dan materi yang mudah dipakai pemangku kepentingan.</p></article>
          </div>
        </section>

        <section id="kolaborasi" className="landing-section landing-container landing-split landing-reveal" aria-labelledby="collab-title">
          <div className="landing-section-copy">
            <span className="landing-eyebrow">{c.collaboration.eyebrow}</span>
            <h2 id="collab-title">{c.collaboration.title}</h2>
            <p>{c.partners.paragraphs[0]}</p>
            <ul className="landing-check-list">
              {c.collaboration.models.map((m) => (
                <li key={m.title}><Check size={17} aria-hidden="true" /><span><strong>{m.title}</strong> — {m.text}</span></li>
              ))}
            </ul>
          </div>
          <div className="landing-workspace-visual">
            <div className="landing-workspace-card">
              <div className="landing-workspace-card-heading"><span className="landing-icon landing-icon-blue"><BarChart3 size={22} aria-hidden="true" /></span><div><span>HRP</span><h3>{c.journey.title}</h3></div></div>
              <ul className="landing-module-list">
                {c.journey.steps.map((s, i) => (
                  <li key={s.title}><span style={{width:28,height:28,borderRadius:999,background:'#eef2ff',display:'inline-flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,color:'#4f6ef7',flex:'0 0 auto'}}>{i + 1}</span><div><strong>{s.title}</strong><div style={{fontSize:'.9rem',color:'var(--landing-muted)'}}>{s.text}</div></div></li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="tim" className="landing-section landing-container landing-reveal" aria-labelledby="team-title">
          <div className="landing-section-intro">
            <span className="landing-eyebrow">{c.team.eyebrow}</span>
            <h2 id="team-title">{c.team.title}</h2>
            <p style={{ maxWidth: 760, marginTop: 12, color: 'var(--landing-muted)' }}>{c.team.description}</p>
          </div>
          <div className="landing-capabilities" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            {c.team.members.map((m) => (
              <article key={m.name} style={{ textAlign: 'center' }}>
                <div style={{ width: 56, height: 56, borderRadius: 999, background: '#eef2ff', color: '#3451c7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, margin: '0 auto 12px' }}>{m.initials}</div>
                <h3>{m.name}</h3>
                <p>{m.role}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="workspace" className="landing-workspace-section landing-section landing-container landing-split landing-reveal" aria-labelledby="workspace-title">
          <div className="landing-section-copy">
            <span className="landing-eyebrow">UNTUK TIM HRP</span>
            <h2 id="workspace-title">Workspace pengelola</h2>
            <p>Tim HRP masuk ke workspace untuk mencatat kegiatan, membuat formulir, melihat pengajuan layanan, dan menyusun laporan evaluasi.</p>
            <ul className="landing-check-list">
              <li><Check size={17} aria-hidden="true" />Rekap kegiatan dan peserta</li>
              <li><Check size={17} aria-hidden="true" />Formulir dan data respons</li>
              <li><Check size={17} aria-hidden="true" />Pengajuan layanan & status</li>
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

        <section id="kontak" className="landing-bottom-cta landing-reveal" aria-labelledby="cta-title">
          <div className="landing-container">
            <span className="landing-eyebrow">{c.contact.eyebrow}</span>
            <h2 id="cta-title">{c.contact.title}</h2>
            <p style={{ maxWidth: 700, margin: '10px auto 0', color: 'var(--landing-muted)' }}>{c.contact.description}</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
              <Button asChild className="landing-button"><a href="#formulir">Ajukan layanan<ArrowRight size={18} aria-hidden="true" /></a></Button>
              <Button asChild className="landing-button landing-button-secondary"><Link href="/blog">Lihat artikel</Link></Button>
            </div>
            {(c.contact.email || c.contact.whatsapp || c.contact.address) && (
              <div style={{ display: 'flex', gap: 18, justifyContent: 'center', flexWrap: 'wrap', marginTop: 22, color: '#53627a', fontSize: '.9rem' }}>
                {c.contact.email && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Mail size={16} aria-hidden="true" />{c.contact.email}</span>}
                {c.contact.whatsapp && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Phone size={16} aria-hidden="true" />{c.contact.whatsapp}</span>}
                {c.contact.address && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><MapPin size={16} aria-hidden="true" />{c.contact.address}</span>}
              </div>
            )}
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-top">
            <div className="landing-footer-brand">
              <BrandMark className="landing-brand" />
              <p>Unit Research &amp; Publication Yayasan Hasnur Centre. Dari pertanyaan lapangan menjadi bukti yang dipercaya.</p>
              <img src="/images/logo-hrp.jpg" alt="HAFECS Research & Publication" width={125} height={60} />
            </div>
            <nav aria-label="Formulir layanan"><h2>Formulir layanan</h2><a href="#pengajuan">Pengajuan kegiatan</a><a href="#masukan">Saran dan masukan</a></nav>
            <nav aria-label="HRP Insight"><h2>HRP Insight</h2><Link href="/ringkasan">Masuk</Link><Link href="/blog">Blog</Link><Link href="/insight">Portal layanan</Link></nav>
          </div>
          <div className="landing-footer-bottom"><span>{c.brand.owner}</span><a href="#landing-main">Ke atas<ArrowUpRight size={14} aria-hidden="true" /></a></div>
        </div>
      </footer>
    </div>
  );
}
