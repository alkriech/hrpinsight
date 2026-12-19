'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, Mail, MapPin, Menu,
  Phone, X,
} from 'lucide-react';
import { profileContent, type ProfileLink } from '@/content/profile';
import './profile-page.css';

const SECTION_IDS = profileContent.nav
  .map(item => item.sectionId)
  .filter((id): id is string => Boolean(id));

export default function ProfilePage() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState(SECTION_IDS[0] ?? '');
  const [openArea, setOpenArea] = useState<number | null>(0);
  const { brand, hero } = profileContent;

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

  const isActive = (item: ProfileLink) => pathname !== '/'
    ? item.href === pathname || (item.href !== '/' && pathname.startsWith(`${item.href}/`))
    : Boolean(item.sectionId && item.sectionId === activeSection);

  return (
    <div className="profile-page">
      <a className="profile-skip" href="#profile-main">Lewati ke konten</a>

      <header className={`profile-header${menuOpen ? ' profile-header-open' : ''}`}>
        <div className="profile-container profile-header-inner">
          <Link href="/" className="profile-brand" aria-label={`${brand.name} — beranda`}>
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
            {profileContent.nav.map(item => (
              <Link
                key={item.href}
                href={item.href}
                className={`profile-nav-link${isActive(item) ? ' profile-nav-active' : ''}`}
                aria-current={isActive(item) ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main id="profile-main" tabIndex={-1}>
        <section id="profil" className="profile-hero" aria-labelledby="profile-title">
          <div className="profile-container profile-hero-inner">
            <div className="profile-hero-copy">
              <span className="profile-eyebrow">{hero.eyebrow}</span>
              <h1 id="profile-title">
                {hero.title}<em>{hero.accent}</em>
              </h1>
              <p className="profile-lead">{hero.description}</p>
              <div className="profile-hero-actions">
                <Link className="profile-button profile-button-primary" href={hero.primary.href}>
                  {hero.primary.label}<ArrowRight size={18} aria-hidden="true" />
                </Link>
                <Link className="profile-button profile-button-ghost" href={hero.secondary.href}>
                  {hero.secondary.label}<ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              </div>
              <p className="profile-hero-note">{hero.note}</p>
            </div>
            <div className="profile-hero-visual" aria-hidden="true">
              <div className="profile-hero-orbit profile-hero-orbit-one" />
              <div className="profile-hero-orbit profile-hero-orbit-two" />
              <div className="profile-hero-card">
                <span className="profile-hero-card-label">HRP · Riset &amp; Publikasi</span>
                <strong>Pertanyaan <em>jelas</em>,<br />bukti yang berguna.</strong>
                <span className="profile-hero-card-line" />
                <span className="profile-hero-card-foot">Dari lapangan · untuk keputusan</span>
              </div>
            </div>
          </div>
        </section>

        <section className="profile-owner" aria-label="Naungan yayasan">
          <div className="profile-container profile-owner-inner">
            <div className="profile-owner-brand">
              {brand.partnerLogo ? (
                <img src={brand.partnerLogo} alt={`Logo ${brand.partnerName}`} width={70} height={70} />
              ) : (
                <span className="profile-owner-mark" aria-hidden="true">HC</span>
              )}
              <div>
                <strong>{brand.partnerName}</strong>
                <span>{brand.partnerTagline}</span>
              </div>
            </div>
            <span className="profile-owner-divider" aria-hidden="true" />
            <p>Di bawah naungan yayasan, HRP menjaga riset tetap dekat dengan kebutuhan lapangan.</p>
          </div>
        </section>

        <section className="profile-section profile-section-light" aria-labelledby="foundation-title">
          <div className="profile-container profile-section-grid">
            <div className="profile-section-heading">
              <span className="profile-eyebrow">{profileContent.aboutFoundation.eyebrow}</span>
              <h2 id="foundation-title">{profileContent.aboutFoundation.title}</h2>
            </div>
            <div className="profile-prose">
              {profileContent.aboutFoundation.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </div>
          </div>
        </section>

        <section className="profile-section" aria-labelledby="hrp-title">
          <div className="profile-container">
            <div className="profile-section-heading profile-section-heading-wide">
              <span className="profile-eyebrow">{profileContent.aboutHrp.eyebrow}</span>
              <h2 id="hrp-title">{profileContent.aboutHrp.title}</h2>
            </div>
            <div className="profile-prose profile-prose-wide">
              {profileContent.aboutHrp.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </div>
            <div className="profile-card-grid profile-card-grid-three">
              {profileContent.aboutHrp.points.map(point => (
                <article className="profile-card" key={point.title}>
                  <span className="profile-card-check"><Check size={17} aria-hidden="true" /></span>
                  <h3>{point.title}</h3>
                  <p>{point.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="profile-section profile-section-blue" aria-labelledby="vision-title">
          <div className="profile-container profile-vision-grid">
            <div>
              <span className="profile-eyebrow profile-eyebrow-light">{profileContent.visionMission.eyebrow}</span>
              <h2 id="vision-title">{profileContent.visionMission.title}</h2>
            </div>
            <div className="profile-vision-body">
              <div className="profile-vision-quote">
                <span>Visi</span>
                <p>{profileContent.visionMission.vision}</p>
              </div>
              <div className="profile-mission">
                <strong>Misi</strong>
                <ol>
                  {profileContent.visionMission.missions.map(mission => <li key={mission}>{mission}</li>)}
                </ol>
              </div>
            </div>
          </div>
        </section>

        <section className="profile-section profile-section-light" aria-labelledby="start-title">
          <div className="profile-container">
            <div className="profile-section-heading profile-section-heading-wide">
              <span className="profile-eyebrow">{profileContent.startingPoint.eyebrow}</span>
              <h2 id="start-title">{profileContent.startingPoint.title}</h2>
              <p>{profileContent.startingPoint.description}</p>
            </div>
            <div className="profile-card-grid profile-card-grid-three">
              {profileContent.startingPoint.items.map((item, index) => (
                <article className="profile-card" key={item.title}>
                  <span className="profile-step-number">{String(index + 1).padStart(2, '0')}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="profile-section" aria-labelledby="journey-title">
          <div className="profile-container">
            <div className="profile-section-heading profile-section-heading-wide">
              <span className="profile-eyebrow">{profileContent.journey.eyebrow}</span>
              <h2 id="journey-title">{profileContent.journey.title}</h2>
            </div>
            <ol className="profile-journey">
              {profileContent.journey.steps.map((step, index) => (
                <li key={step.title}>
                  <span className="profile-journey-number">{index + 1}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="layanan" className="profile-section profile-section-light" aria-labelledby="solutions-title">
          <div className="profile-container">
            <div className="profile-section-heading profile-section-heading-wide">
              <span className="profile-eyebrow">{profileContent.solutionAreas.eyebrow}</span>
              <h2 id="solutions-title">{profileContent.solutionAreas.title}</h2>
              <p>{profileContent.solutionAreas.intro}</p>
            </div>
            <div className="profile-accordion">
              {profileContent.solutionAreas.items.map((area, index) => {
                const open = openArea === index;
                return (
                  <article className={`profile-accordion-item${open ? ' is-open' : ''}`} key={area.title}>
                    <h3>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`solution-detail-${index}`}
                        onClick={() => setOpenArea(open ? null : index)}
                      >
                        <span className="profile-accordion-number">{String(index + 1).padStart(2, '0')}</span>
                        <span className="profile-accordion-copy">
                          <strong>{area.title}</strong>
                          <span>{area.summary}</span>
                        </span>
                        <ChevronDown size={20} aria-hidden="true" />
                      </button>
                    </h3>
                    <div id={`solution-detail-${index}`} className="profile-accordion-panel" hidden={!open}>
                      <p>{area.detail}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="profile-section" aria-labelledby="examples-title">
          <div className="profile-container">
            <div className="profile-section-heading profile-section-heading-wide">
              <span className="profile-eyebrow">{profileContent.examples.eyebrow}</span>
              <h2 id="examples-title">{profileContent.examples.title}</h2>
              <p>{profileContent.examples.note}</p>
            </div>
            <div className="profile-card-grid profile-card-grid-three">
              {profileContent.examples.items.map(item => (
                <article className="profile-card profile-card-example" key={item.title}>
                  <span className="profile-card-tag">Ilustrasi</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="profile-section profile-section-light" aria-labelledby="process-title">
          <div className="profile-container profile-section-grid">
            <div className="profile-section-heading">
              <span className="profile-eyebrow">{profileContent.researchProcess.eyebrow}</span>
              <h2 id="process-title">{profileContent.researchProcess.title}</h2>
            </div>
            <ol className="profile-process">
              {profileContent.researchProcess.steps.map((step, index) => (
                <li key={step}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="kolaborasi" className="profile-section" aria-labelledby="collaboration-title">
          <div className="profile-container">
            <div className="profile-section-heading profile-section-heading-wide">
              <span className="profile-eyebrow">{profileContent.collaboration.eyebrow}</span>
              <h2 id="collaboration-title">{profileContent.collaboration.title}</h2>
            </div>
            <div className="profile-card-grid profile-card-grid-three">
              {profileContent.collaboration.models.map((model, index) => (
                <article className="profile-card profile-card-model" key={model.title}>
                  <span className="profile-card-check">{String(index + 1).padStart(2, '0')}</span>
                  <h3>{model.title}</h3>
                  <p>{model.text}</p>
                  <span className="profile-model-fit">{model.fit}</span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="profile-section profile-section-muted" aria-labelledby="partners-title">
          <div className="profile-container profile-partners-grid">
            <div className="profile-section-heading">
              <span className="profile-eyebrow">{profileContent.partners.eyebrow}</span>
              <h2 id="partners-title">{profileContent.partners.title}</h2>
            </div>
            <div className="profile-prose">
              {profileContent.partners.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </div>
          </div>
        </section>

        <section id="tim" className="profile-section profile-section-light" aria-labelledby="team-title">
          <div className="profile-container">
            <div className="profile-section-heading profile-section-heading-wide">
              <span className="profile-eyebrow">{profileContent.team.eyebrow}</span>
              <h2 id="team-title">{profileContent.team.title}</h2>
              <p>{profileContent.team.description}</p>
            </div>
            <div className="profile-team-grid">
              {profileContent.team.members.map(member => (
                <article className="profile-team-card" key={member.name}>
                  <span className="profile-team-avatar" aria-hidden="true">{member.initials}</span>
                  <strong>{member.name}</strong>
                  <span>{member.role}</span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="kontak" className="profile-section profile-contact" aria-labelledby="contact-title">
          <div className="profile-container profile-contact-inner">
            <div>
              <span className="profile-eyebrow profile-eyebrow-light">{profileContent.contact.eyebrow}</span>
              <h2 id="contact-title">{profileContent.contact.title}</h2>
              <p>{profileContent.contact.description}</p>
            </div>
            <div className="profile-contact-actions">
              {profileContent.contact.actions.map(action => (
                <Link key={action.href} className="profile-button profile-button-primary" href={action.href}>
                  {action.label}<ArrowRight size={18} aria-hidden="true" />
                </Link>
              ))}
              <div className="profile-contact-detail">
                {profileContent.contact.email && (
                  <span><Mail size={16} aria-hidden="true" />{profileContent.contact.email}</span>
                )}
                {profileContent.contact.whatsapp && (
                  <span><Phone size={16} aria-hidden="true" />{profileContent.contact.whatsapp}</span>
                )}
                {profileContent.contact.address && (
                  <span><MapPin size={16} aria-hidden="true" />{profileContent.contact.address}</span>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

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
