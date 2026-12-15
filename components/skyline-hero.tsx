'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, BarChart3, CalendarDays, Check, ClipboardList, FileText,
  LayoutDashboard, LockKeyhole, MessagesSquare, Sparkles, TrendingUp, Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import './skyline-hero.css';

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
  { title: 'Survei kepuasan peserta', meta: '18 respons · kemarin', tone: 'violet' },
  { title: 'Asesmen kompetensi staf', meta: '31 respons · 3 hari lalu', tone: 'green' },
];

const STATS = [
  { label: 'Kegiatan aktif', value: '12', note: '4 berjalan minggu ini', icon: CalendarDays, tone: 'blue' },
  { label: 'Formulir terbit', value: '8', note: '2 menunggu ditutup', icon: FileText, tone: 'violet' },
  { label: 'Respons masuk', value: '246', note: 'Naik 18% dari bulan lalu', icon: MessagesSquare, tone: 'green' },
  { label: 'Laporan selesai', value: '5', note: 'Siap dicetak', icon: BarChart3, tone: 'orange' },
] as const;

/**
 * Hero illustration for the landing page. The dashboard is decorative and
 * intentionally contains no controls or real data, so it is hidden from
 * assistive technology and cannot receive keyboard focus.
 */
export function SkylineHero() {
  const reduceMotion = useReducedMotion();
  const float = reduceMotion
    ? undefined
    : { y: [0, -7, 0] };
  const floatTransition = { duration: 6, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <div className="skyline-hero">
      <div className="skyline-sky" aria-hidden="true">
        <span className="skyline-cloud skyline-cloud-a" />
        <span className="skyline-cloud skyline-cloud-b" />
        <span className="skyline-cloud skyline-cloud-c" />
      </div>

      <div className="skyline-copy">
        <span className="skyline-eyebrow">
          <Sparkles size={14} aria-hidden="true" />
          HAFECS Research &amp; Publication
        </span>
        <h1 id="landing-title" className="skyline-title">
          Kelola pelatihan,<br /><span>baca hasilnya.</span>
        </h1>
        <p className="skyline-lede">
          Catat kegiatan, susun formulir, lalu baca hasil evaluasi di satu tempat.
          Formulir layanan bisa diisi tanpa akun.
        </p>
        <div className="skyline-actions">
          <Button asChild className="landing-button">
            <a href="#formulir">Lihat formulir<ArrowRight size={18} aria-hidden="true" /></a>
          </Button>
          <Button asChild className="landing-button landing-button-secondary">
            <Link href="/ringkasan">Masuk ke workspace</Link>
          </Button>
        </div>
        <p className="landing-hero-note">
          <Check size={15} aria-hidden="true" />
          Formulir bisa diisi tanpa akun
        </p>
      </div>

      <div className="skyline-stage" aria-hidden="true">
        <div className="skyline-window">
          <div className="skyline-window-bar">
            <span className="skyline-window-dots"><i /><i /><i /></span>
            <span className="skyline-window-address">
              <LockKeyhole size={11} />
              hrp-insight / ringkasan
            </span>
            <span className="skyline-window-demo"><i />Mode demo</span>
          </div>

          <div className="skyline-app">
            <div className="skyline-side">
              <div className="skyline-side-brand">hrp<span>insight</span><i /></div>
              <div className="skyline-side-label">Workspace</div>
              <ul className="skyline-side-nav">
                <li className="is-active"><LayoutDashboard size={15} />Ringkasan</li>
                <li><CalendarDays size={15} />Kegiatan</li>
                <li><FileText size={15} />Formulir</li>
                <li><BarChart3 size={15} />Laporan</li>
              </ul>
              <div className="skyline-side-user">
                <span className="skyline-avatar">HR</span>
                <div><strong>Tim HRP</strong><small>Pengelola</small></div>
              </div>
            </div>

            <div className="skyline-main">
              <div className="skyline-main-head">
                <div>
                  <span className="skyline-kicker">Workspace HRP</span>
                  <div className="skyline-greeting">Selamat pagi, Tim HRP</div>
                </div>
                <span className="skyline-period">Jan–Jun 2026</span>
              </div>

              <div className="skyline-stats">
                {STATS.map(stat => {
                  const Icon = stat.icon;
                  return (
                    <div className={`skyline-stat is-${stat.tone}`} key={stat.label}>
                      <span className="skyline-stat-icon"><Icon size={15} /></span>
                      <div>
                        <small>{stat.label}</small>
                        <strong>{stat.value}</strong>
                        <em>{stat.note}</em>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="skyline-panels">
                <div className="skyline-chart">
                  <div className="skyline-panel-head">
                    <span>Respons per bulan</span>
                    <span className="skyline-legend"><i />Tahun ini</span>
                  </div>
                  <div className="skyline-bars">
                    {MONTHS.map((month, index) => (
                      <div className="skyline-bar" key={month.label}>
                        <span className={index === MONTHS.length - 1 ? 'is-current' : undefined} style={{ height: `${month.value}%` }} />
                        <small>{month.label}</small>
                      </div>
                    ))}
                  </div>
                  <div className="skyline-chart-foot">
                    <span><TrendingUp size={12} />246 respons</span>
                    <span>Rata-rata 41 per bulan</span>
                  </div>
                </div>

                <div className="skyline-activity">
                  <div className="skyline-panel-head">
                    <span>Aktivitas terakhir</span>
                    <span className="skyline-more">Lihat semua</span>
                  </div>
                  <ul>
                    {ACTIVITY.map(item => (
                      <li key={item.title}>
                        <span className={`skyline-activity-icon is-${item.tone}`}>
                          {item.tone === 'violet' ? <ClipboardList size={13} /> : item.tone === 'green' ? <Users size={13} /> : <FileText size={13} />}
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

        <motion.div className="skyline-float skyline-float-a" animate={float} transition={floatTransition}>
          <span><Check size={13} /></span>Formulir terbit
        </motion.div>
        <motion.div
          className="skyline-float skyline-float-b"
          animate={float ? { y: [0, 6, 0] } : undefined}
          transition={{ ...floatTransition, duration: 7, delay: 0.8 }}
        >
          <span><MessagesSquare size={13} /></span>246 respons masuk
        </motion.div>
      </div>

      <ul className="skyline-marquee" role="list" aria-label="Alur kerja HRP">
        <li>Pengajuan</li>
        <li>Formulir</li>
        <li>Respons</li>
        <li>Laporan</li>
        <li>Evaluasi</li>
      </ul>
    </div>
  );
}
