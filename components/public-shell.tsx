'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BrandMark } from './brand';
import { profileContent } from '@/content/profile';
import './landing.css';

const NAV = [
  { label: 'Profil', href: '/#profil' },
  { label: 'Layanan', href: '/#layanan' },
  { label: 'Kolaborasi', href: '/#kolaborasi' },
  { label: 'Tim', href: '/#tim' },
  { label: 'Formulir', href: '/#formulir' },
  { label: 'Kontak', href: '/#kontak' },
  { label: 'Blog', href: '/blog' },
] as const;

export default function PublicShell({
  children,
  mainId = 'landing-main',
  className = '',
}: {
  children: ReactNode;
  mainId?: string;
  className?: string;
}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { brand } = profileContent;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className={`landing-page${className ? ` ${className}` : ''}`}>
      <a className="landing-skip" href={`#${mainId}`}>Lewati ke konten</a>
      <header className={`landing-header${scrolled ? ' landing-header-scrolled' : ''}`}>
        <div className="landing-container landing-header-inner">
          <BrandMark className="landing-brand" />
          <button type="button" className="landing-menu-toggle" aria-expanded={menuOpen} aria-controls="landing-nav" aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'} onClick={() => setMenuOpen(v => !v)}>
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
          <nav id="landing-nav" className={`landing-nav${menuOpen ? ' is-open' : ''}`} aria-label="Navigasi utama">
            {NAV.map((item) => {
              const active = item.href === '/blog' && pathname.startsWith('/blog');
              return item.href.startsWith('/#') ? (
                <a key={item.href} href={item.href} aria-current={active ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{item.label}</a>
              ) : (
                <Link key={item.href} href={item.href} aria-current={active ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{item.label}</Link>
              );
            })}
          </nav>
          <Button asChild className="landing-button landing-header-login">
            <Link href="/ringkasan">Masuk<ArrowRight size={17} aria-hidden="true" /></Link>
          </Button>
        </div>
      </header>

      <main id={mainId} tabIndex={-1}>{children}</main>

      <footer className="landing-footer">
        <div className="landing-container">
          <div className="landing-footer-top">
            <div className="landing-footer-brand">
              <BrandMark className="landing-brand" />
              <p>Unit Research &amp; Publication Yayasan Hasnur Centre. Dari pertanyaan lapangan menjadi bukti yang dipercaya.</p>
              <img src="/images/logo-hrp.jpg" alt={brand.logoAlt} width={125} height={60} />
            </div>
            <nav aria-label="Formulir layanan"><h2>Formulir layanan</h2><Link href="/#pengajuan">Pengajuan kegiatan</Link><Link href="/#masukan">Saran dan masukan</Link></nav>
            <nav aria-label="HRP Insight"><h2>HRP Insight</h2><Link href="/ringkasan">Masuk</Link><Link href="/blog">Blog</Link><Link href="/insight">Portal layanan</Link></nav>
          </div>
          <div className="landing-footer-bottom"><span>{brand.owner}</span><a href={`#${mainId}`}>Ke atas<ArrowUpRight size={14} aria-hidden="true" /></a></div>
        </div>
      </footer>
    </div>
  );
}
