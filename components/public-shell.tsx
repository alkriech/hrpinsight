'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { profileContent } from '@/content/profile';
import './profile-page.css';

const SECTION_IDS = profileContent.nav
  .map(item => item.sectionId)
  .filter((id): id is string => Boolean(id));

export default function PublicShell({
  children,
  mainId = 'profile-main',
  className = '',
}: {
  children: ReactNode;
  mainId?: string;
  className?: string;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState(SECTION_IDS[0] ?? '');
  const { brand } = profileContent;

  useEffect(() => {
    if (pathname !== '/') return;
    const onScroll = () => {
      const threshold = 150;
      let current = SECTION_IDS[0] ?? '';
      for (const id of SECTION_IDS) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= threshold) current = id;
      }
      setActiveSection(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const isActive = (href: string, sectionId?: string) => pathname !== '/'
    ? href === pathname || (href !== '/' && pathname.startsWith(`${href}/`))
    : Boolean(sectionId && sectionId === activeSection);

  return (
    <div className={`profile-page${className ? ` ${className}` : ''}`}>
      <a className="profile-skip" href={`#${mainId}`}>Lewati ke konten</a>

      <header className={`profile-header${menuOpen ? ' profile-header-open' : ''}`}>
        <div className="profile-container profile-header-inner">
          <Link href="/" className="profile-brand" aria-label={`${brand.name} — beranda`} onClick={() => setMenuOpen(false)}>
            <img src={brand.logo} alt={brand.logoAlt} width={46} height={46} />
            <span className="profile-brand-copy">
              <strong>{brand.shortName}</strong>
              <span>{brand.name}</span>
            </span>
          </Link>

          <button
            type="button"
            className="profile-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="profile-nav"
            aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            onClick={() => setMenuOpen(value => !value)}
          >
            {menuOpen ? <X size={23} aria-hidden="true" /> : <Menu size={23} aria-hidden="true" />}
          </button>

          <nav id="profile-nav" className="profile-nav" aria-label="Navigasi utama">
            {profileContent.nav.map(item => {
              const active = isActive(item.href, item.sectionId);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`profile-nav-link${active ? ' profile-nav-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main id={mainId} tabIndex={-1}>{children}</main>

      <footer className="profile-footer">
        <div className="profile-container profile-footer-inner">
          <div className="profile-footer-brand">
            <img src={brand.logo} alt={brand.logoAlt} width={54} height={54} />
            <div>
              <strong>{brand.name}</strong>
              <p>{profileContent.footer.note}</p>
            </div>
          </div>
          <nav aria-label="Tautan kaki halaman">
            {profileContent.footer.links.map(link => (
              <Link key={link.href} href={link.href}>{link.label}</Link>
            ))}
            <Link href="/">Ke atas<ArrowUpRight size={14} aria-hidden="true" /></Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
