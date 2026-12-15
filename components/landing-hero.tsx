'use client';

import Link from 'next/link';
import { ArrowRight, BarChart3, CalendarDays, ClipboardList, FileText, LayoutDashboard, LockKeyhole, MessagesSquare, TrendingUp, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import './landing-hero.css';

const MONTHS = [
  { label: 'Jan', value: 38 },
  { label: 'Feb', value: 54 },
  { label: 'Mar', value: 46 },
  { label: 'Apr', value: 71 },
  { label: 'Mei', value: 63 },
  { label: 'Jun', value: 88 },
];

const ACTIVITY = [
  { title: 'Evaluasi IHT Batch 4', meta: '42 respons · 2 jam lalu', tone: 'blue' },
  { title: 'Survei kepuasan peserta', meta: '18 respons · kemarin', tone: 'gold' },
  { title: 'Asesmen kompetensi staf', meta: '31 respons · 3 hari lalu', tone: 'green' },
];

const STATS = [
  { label: 'Kegiatan aktif', value: '12', note: '4 berjalan minggu ini', icon: CalendarDays },
  { label: 'Formulir terbit', value: '8', note: '2 menunggu ditutup', icon: FileText },
  { label: 'Respons masuk', value: '246', note: 'Naik 18% dari bulan lalu', icon: MessagesSquare },
  { label: 'Laporan selesai', value: '34', note: 'Siap diunduh kapan saja', icon: BarChart3 },
];

export function LandingHero() {
  return (
    <div className="archive-hero">
      <div className="archive-hero-copy">
        <div className="archive-rail" aria-hidden="true">
          <span className="archive-rail-no">01</span>
          <span className="archive-rail-line" />
        </div>
        <div className="archive-hero-main">
          <span className="archive-seal">
            <span className="archive-seal-mark" aria-hidden="true"><i /><i /></span>
            <span className="landing-eyebrow">HAFECS Research &amp; Publication</span>
          </span>
          <h1 id="landing-title" className="archive-title">Aplikasi pengelolaan dan evaluasi pelatihan</h1>
          <p className="archive-lede">HRP Insight dipakai tim HRP untuk mencatat kegiatan pelatihan, membuat formulir, dan melihat hasil evaluasi peserta. Formulir layanan dapat diisi tanpa membuat akun.</p>
          <div className="archive-actions">
            <Button asChild className="landing-button"><a href="#formulir">Buka formulir<ArrowRight size={18} aria-hidden="true" /></a></Button>
            <Button asChild className="landing-button landing-button-secondary"><Link href="/ringkasan">Masuk ke workspace</Link></Button>
          </div>
        </div>
      </div>

      <div className="archive-stage" aria-hidden="true">
        <div className="archive-sheet">
          <div className="archive-sheet-top">
            <div className="archive-punches"><span /><span /><span /></div>
            <span className="archive-doc-id">HRP INSIGHT / RINGKASAN</span>
            <span className="archive-doc-mark">HRP<span className="archive-gold-dot" /></span>
          </div>
          <div className="archive-window">
            <div className="archive-window-bar">
              <span className="archive-window-dots"><i /><i /><i /></span>
              <span className="archive-window-address"><LockKeyhole size={11} />hrp-insight / ringkasan</span>
            </div>
            <div className="archive-app">
              <div className="archive-side">
                <div className="archive-side-brand">hrp<span>insight</span><i /></div>
                <div className="archive-side-label">Workspace</div>
                <ul className="archive-side-nav">
                  <li className="is-active"><LayoutDashboard size={15} />Ringkasan</li>
                  <li><CalendarDays size={15} />Kegiatan</li>
                  <li><FileText size={15} />Formulir</li>
                  <li><BarChart3 size={15} />Laporan</li>
                </ul>
              </div>
              <div className="archive-main">
                <div className="archive-main-head">
                  <div>
                    <span className="archive-kicker">RINGKASAN</span>
                    <h2>Selamat datang, tim HRP</h2>
                    <p>Pantau kegiatan, formulir, dan laporan evaluasi dari satu tempat.</p>
                  </div>
                  <span className="archive-main-date">April 2026</span>
                </div>
                <div className="archive-stats">
                  {STATS.map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div className="archive-stat" key={stat.label}>
                        <span className="archive-stat-icon"><Icon size={15} /></span>
                        <div>
                          <small>{stat.label}</small>
                          <strong>{stat.value}</strong>
                          <em>{stat.note}</em>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="archive-panels">
                  <div className="archive-chart">
                    <div className="archive-panel-head">
                      <span>Respons per bulan</span>
                      <span className="archive-legend"><i />Tahun ini</span>
                    </div>
                    <div className="archive-bars">
                      {MONTHS.map((month, index) => (
                        <div className="archive-bar" key={month.label}>
                          <span className={index === MONTHS.length - 1 ? 'is-current' : undefined} style={{ height: `${month.value}%` }} />
                          <small>{month.label}</small>
                        </div>
                      ))}
                    </div>
                    <div className="archive-chart-foot">
                      <span><TrendingUp size={12} />246 respons</span>
                      <span>Rata-rata 41 per bulan</span>
                    </div>
                  </div>
                  <div className="archive-activity">
                    <div className="archive-panel-head">
                      <span>Aktivitas terakhir</span>
                      <span className="archive-more">Lihat semua</span>
                    </div>
                    <ul>
                      {ACTIVITY.map(item => (
                        <li key={item.title}>
                          <span className={`archive-activity-icon is-${item.tone}`}>
                            {item.tone === 'gold' ? <ClipboardList size={13} /> : item.tone === 'green' ? <Users size={13} /> : <FileText size={13} />}
                          </span>
                          <div><strong>{item.title}</strong><small>{item.meta}</small></div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="archive-stamp"><span>HRP</span><small>RESEARCH &amp; PUBLICATION</small></div>
        </div>
      </div>
    </div>
  );
}
