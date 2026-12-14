'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight, BarChart3, CalendarDays, Check, ClipboardList,
  Download, FileText, History, Inbox, LayoutDashboard, LockKeyhole, Search,
  ShieldCheck, Users,
} from 'lucide-react';
import './landing-mocks.css';

/**
 * Decorative product mocks for the landing page. Everything here is wrapped in
 * aria-hidden by the exported sections and contains no focusable controls, so
 * the sample data is never announced or reachable by keyboard.
 */

function WindowBar({ path, sample = true }: { path: string; sample?: boolean }) {
  return (
    <div className="lm-window-bar">
      <span className="lm-dots" aria-hidden="true"><i /><i /><i /></span>
      <span className="lm-address"><LockKeyhole size={10} aria-hidden="true" />{path}</span>
      {sample && <span className="lm-sample">Contoh data</span>}
    </div>
  );
}

function MockWindow({ path, className = '', children, sample = true }: {
  path: string; className?: string; children: ReactNode; sample?: boolean;
}) {
  return (
    <div className={`lm-window ${className}`}>
      <WindowBar path={path} sample={sample} />
      <div className="lm-window-body">{children}</div>
    </div>
  );
}

function MockSidebar({ active = 'Ringkasan' }: { active?: string }) {
  const items = [
    ['Ringkasan', LayoutDashboard],
    ['Rekap pelatihan', CalendarDays],
    ['Formulir', ClipboardList],
    ['Ajuan publik', Inbox],
    ['Laporan dan analisis', BarChart3],
  ] as const;
  return (
    <aside className="lm-sidebar">
      <div className="lm-brand">hrp<span>insight</span><i aria-hidden="true" /></div>
      <div className="lm-side-label">Workspace</div>
      <ul className="lm-side-nav">
        {items.map(([label, Icon]) => (
          <li key={label} className={label === active ? 'is-active' : undefined}>
            <Icon size={14} aria-hidden="true" />{label}
          </li>
        ))}
      </ul>
      <div className="lm-side-user">
        <span className="lm-avatar">HR</span>
        <span className="lm-user-text"><strong>Tim HRP</strong><small>Administrator</small></span>
      </div>
    </aside>
  );
}

function StatTile({ label, value, icon: Icon, tone }: {
  label: string; value: string; icon: typeof CalendarDays; tone: string;
}) {
  return (
    <div className={`lm-stat is-${tone}`}>
      <span className="lm-stat-icon"><Icon size={14} aria-hidden="true" /></span>
      <span className="lm-stat-text">
        <small>{label}</small>
        <strong>{value}</strong>
      </span>
    </div>
  );
}

function PanelHead({ title, aside }: { title: string; aside?: string }) {
  return (
    <div className="lm-panel-head">
      <span>{title}</span>
      {aside && <span className="lm-muted">{aside}</span>}
    </div>
  );
}

function Status({ value }: { value: string }) {
  const tone = value === 'Selesai' || value === 'Disetujui' || value === 'Aktif' || value === 'Terenkripsi'
    ? 'ok'
    : value === 'Berlangsung' || value === 'Terbuka'
      ? 'run'
      : value === 'Rencana' || value === 'Belum aktif'
        ? 'wait'
        : 'done';
  return <span className={`lm-status is-${tone}`}>{value}</span>;
}

const RECENT = [
  { name: 'Pelatihan IHT Dasar', meta: 'IHT · 12 Mar', status: 'Selesai' },
  { name: 'Bootcamp Kolaborasi', meta: 'Bootcamp · 04 Apr', status: 'Berlangsung' },
  { name: 'TLC Lanjutan', meta: 'TLC · 21 Mei', status: 'Rencana' },
];

const FORMS = [
  { name: 'Evaluasi Kegiatan', meta: 'Post-test · 42 respons', status: 'Terbuka' },
  { name: 'Survei Kebutuhan', meta: 'Survei Kebutuhan · 28 respons', status: 'Terbuka' },
  { name: 'Pre-test', meta: 'Pre-test · 31 respons', status: 'Draf' },
];

const RECAP_ROWS = [
  ['Pelatihan IHT Dasar', 'IHT', '12 Mar', 'Selesai', '3', '84'],
  ['Bootcamp Kolaborasi', 'Bootcamp', '04 Apr', 'Berlangsung', '2', '37'],
  ['TLC Lanjutan', 'TLC', '21 Mei', 'Rencana', '1', '0'],
  ['Research Academy', 'Research Academy', '09 Jun', 'Selesai', '4', '25'],
] as const;

function RecapTable({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`lm-table${compact ? ' is-compact' : ''}`}>
      <div className="lm-tr is-head">
        <span>Kegiatan</span><span>Program</span><span>Tanggal</span><span>Status</span><span>Formulir</span><span>Respons</span>
      </div>
      {RECAP_ROWS.slice(0, compact ? 3 : 4).map(row => (
        <div className="lm-tr" key={row[0]}>
          <span><strong>{row[0]}</strong></span>
          <span>{row[1]}</span>
          <span>{row[2]}</span>
          <span><Status value={row[3]} /></span>
          <span>{row[4]}</span>
          <span>{row[5]}</span>
        </div>
      ))}
    </div>
  );
}

function Toolbar({ withAction = false }: { withAction?: boolean }) {
  return (
    <div className="lm-toolbar">
      <span className="lm-search"><Search size={11} aria-hidden="true" />Cari</span>
      <span className="lm-filter">2026</span>
      <span className="lm-filter">Program</span>
      {withAction && <span className="lm-action-chip">Buat kegiatan</span>}
    </div>
  );
}

export function HeroDashboard() {
  const reduceMotion = useReducedMotion();
  const drift = reduceMotion ? undefined : { y: [0, -6, 0] };
  const driftAlt = reduceMotion ? undefined : { y: [0, 5, 0] };

  return (
    <div className="lm-hero-stage" aria-hidden="true">
      <span className="lm-ambient lm-ambient-a" />
      <span className="lm-ambient lm-ambient-b" />
      <MockWindow path="hrp-insight / ringkasan" className="lm-hero-window">
        <div className="lm-app">
          <MockSidebar />
          <div className="lm-main">
            <div className="lm-main-head">
              <span className="lm-heading-group">
                <small className="lm-kicker">WORKSPACE</small>
                <strong className="lm-page-title">Ringkasan</strong>
              </span>
              <span className="lm-period">2026</span>
            </div>
            <div className="lm-stats">
              <StatTile label="Kegiatan pelatihan" value="12" icon={CalendarDays} tone="blue" />
              <StatTile label="Formulir" value="8" icon={ClipboardList} tone="violet" />
              <StatTile label="Respons masuk" value="246" icon={Inbox} tone="green" />
              <StatTile label="Target peserta" value="480" icon={Users} tone="orange" />
            </div>
            <div className="lm-dash-grid">
              <div className="lm-panel">
                <PanelHead title="Jenis kegiatan" aside="Program" />
                <div className="lm-hbars">
                  {[['IHT', 92], ['TLC', 68], ['Bootcamp', 54], ['Elevate Class', 38]].map(([label, width]) => (
                    <div className="lm-hbar" key={label}>
                      <span>{label}</span>
                      <span className="lm-track"><i style={{ width: `${width}%` }} /></span>
                    </div>
                  ))}
                </div>
                <div className="lm-panel-foot"><span>4 program</span><span>Lihat semua <ArrowUpRight size={11} /></span></div>
              </div>
              <div className="lm-stack">
                <div className="lm-panel">
                  <PanelHead title="Kegiatan terbaru" aside="Lihat semua" />
                  <ul className="lm-list">
                    {RECENT.map(item => (
                      <li key={item.name}>
                        <span className="lm-list-icon is-blue"><CalendarDays size={12} aria-hidden="true" /></span>
                        <span className="lm-list-text"><strong>{item.name}</strong><small>{item.meta}</small></span>
                        <Status value={item.status} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="lm-panel">
                  <PanelHead title="Formulir" aside="3 terbaru" />
                  <ul className="lm-list is-tight">
                    {FORMS.map(item => (
                      <li key={item.name}>
                        <span className="lm-list-icon is-violet"><FileText size={12} aria-hidden="true" /></span>
                        <span className="lm-list-text"><strong>{item.name}</strong><small>{item.meta}</small></span>
                        <span className="lm-count">{item.status}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="lm-report-strip">
                  <span><BarChart3 size={12} aria-hidden="true" />Laporan dan analisis</span>
                  <span className="lm-mini-bars"><i /><i /><i /><i /><i /></span>
                  <Status value="Disetujui" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </MockWindow>
      <motion.div className="lm-float lm-float-a" animate={drift} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
        <span><Check size={12} aria-hidden="true" /></span>Formulir terbit
      </motion.div>
      <motion.div className="lm-float lm-float-b" animate={driftAlt} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}>
        <span><BarChart3 size={12} aria-hidden="true" /></span>Laporan siap
      </motion.div>
    </div>
  );
}

const REQUEST_FIELDS = ['Nama pengusul', 'Unit atau bagian', 'Topik kegiatan', 'Perkiraan jumlah peserta', 'Kebutuhan dan alasan'];
const FEEDBACK_FIELDS = ['Nama (opsional)', 'Email atau WhatsApp (opsional)', 'Nama pelatihan yang diikuti (opsional)', 'Masukan Anda'];

export function FormPreview({ kind }: { kind: 'request' | 'feedback' }) {
  const fields = kind === 'request' ? REQUEST_FIELDS : FEEDBACK_FIELDS;
  return (
    <div className={`lm-form-preview is-${kind}`} aria-hidden="true">
      <div className="lm-form-bar">
        <span className="lm-dots"><i /><i /><i /></span>
        <span>{kind === 'request' ? 'Pengajuan kegiatan' : 'Saran dan masukan'}</span>
        <span className="lm-sample-inline">Contoh data</span>
      </div>
      <div className="lm-form-fields">
        {fields.map((field, index) => (
          <div className="lm-field" key={field}>
            <small>{field}</small>
            <span className={`lm-input${index === fields.length - 1 ? ' is-area' : ''}`} />
          </div>
        ))}
      </div>
      <div className="lm-form-actions">
        <span className="lm-primary-chip">{kind === 'request' ? 'Kirim' : 'Kirim masukan'}</span>
        <span className="lm-ghost-chip">Honey pot</span>
      </div>
    </div>
  );
}

export function RecapMock() {
  return (
    <div className="lm-recap" aria-hidden="true">
      <Toolbar withAction />
      <RecapTable />
      <div className="lm-table-foot">
        <span>1–4 dari 4</span>
        <span className="lm-export"><Download size={11} aria-hidden="true" />Ekspor CSV</span>
      </div>
    </div>
  );
}

export function AnalysisMock() {
  return (
    <div className="lm-analysis" aria-hidden="true">
      <div className="lm-report-stats">
        <span><small>Formulir</small><strong>3</strong></span>
        <span><small>Respons dianalisis</small><strong>146</strong></span>
        <span><small>Pasangan pre/post</small><strong>42</strong></span>
      </div>
      <div className="lm-report-grid">
        <div className="lm-panel">
          <PanelHead title="Evaluasi Kegiatan" aside="Contoh data" />
          <div className="lm-hbars is-distribution">
            {[['Sangat baik', 74], ['Baik', 58], ['Cukup', 26], ['Perlu perbaikan', 12]].map(([label, width]) => (
              <div className="lm-hbar" key={label}>
                <span>{label}</span>
                <span className="lm-track"><i style={{ width: `${width}%` }} /></span>
              </div>
            ))}
          </div>
        </div>
        <div className="lm-panel">
          <PanelHead title="Pre-test / Post-test" aside="Skor" />
          <div className="lm-vbars">
            {[['Pre-test', 68], ['Post-test', 84]].map(([label, height]) => (
              <div className="lm-vbar" key={label}>
                <span className="lm-vtrack"><i style={{ height: `${height}%` }} /></span>
                <small>{label}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="lm-qc-foot"><span>QC laporan</span><Status value="Disetujui" /></div>
    </div>
  );
}

export function PrivacyTileMock() {
  return (
    <div className="lm-privacy-tile" aria-hidden="true">
      <div className="lm-privacy-lead">
        <span className="lm-shield"><ShieldCheck size={24} strokeWidth={1.6} aria-hidden="true" /></span>
        <span><strong>Enkripsi respons</strong><small>Terenkripsi</small></span>
      </div>
      <div className="lm-privacy-cells">
        <span><small>Peran</small><strong>Administrator</strong></span>
        <span><small>Masa simpan</small><strong>365 hari</strong></span>
        <span><small>Akses</small><strong>Perlu login</strong></span>
      </div>
    </div>
  );
}

export function WorkspaceMock() {
  const reduceMotion = useReducedMotion();
  const drift = reduceMotion ? undefined : { y: [0, -7, 0] };
  const driftAlt = reduceMotion ? undefined : { y: [0, 6, 0] };

  return (
    <div className="lm-workspace-stage" aria-hidden="true">
      <MockWindow path="hrp-insight / kegiatan" className="lm-workspace-window">
        <div className="lm-app">
          <MockSidebar active="Rekap pelatihan" />
          <div className="lm-main">
            <div className="lm-main-head">
              <span className="lm-heading-group">
                <small className="lm-kicker">WORKSPACE</small>
                <strong className="lm-page-title">Rekap pelatihan</strong>
              </span>
              <span className="lm-action-chip">Buat kegiatan</span>
            </div>
            <Toolbar />
            <RecapTable compact />
            <div className="lm-panel lm-program-panel">
              <PanelHead title="Jenis kegiatan" aside="4 program" />
              <div className="lm-hbars">
                {[['IHT', 92], ['TLC', 68], ['Bootcamp', 54], ['Elevate Class', 38]].map(([label, width]) => (
                  <div className="lm-hbar" key={label}>
                    <span>{label}</span>
                    <span className="lm-track"><i style={{ width: `${width}%` }} /></span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </MockWindow>
      <motion.div className="lm-overlay lm-overlay-form" animate={drift} transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}>
        <div className="lm-overlay-head"><ClipboardList size={13} aria-hidden="true" /><strong>Formulir</strong><span>12 butir</span></div>
        <ul>
          <li><span>Nama peserta</span><small>Teks singkat</small></li>
          <li><span>Penilaian materi</span><small>Skala Likert</small></li>
          <li><span>Saran</span><small>Paragraf</small></li>
        </ul>
      </motion.div>
      <motion.div className="lm-overlay lm-overlay-report" animate={driftAlt} transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}>
        <div className="lm-overlay-head"><BarChart3 size={13} aria-hidden="true" /><strong>Laporan dan analisis</strong><Status value="Disetujui" /></div>
        <div className="lm-vbars is-small">
          {[['Pre', 68], ['Post', 84]].map(([label, height]) => (
            <div className="lm-vbar" key={label}>
              <span className="lm-vtrack"><i style={{ height: `${height}%` }} /></span>
              <small>{label}</small>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

const ROLES = [
  ['Administrator', 'Aktif', 'Aktif'],
  ['Staf HRP', 'Aktif', 'Aktif'],
  ['Pimpinan', 'Aktif', 'Belum aktif'],
] as const;

export function PrivacyMock() {
  return (
    <div className="lm-privacy-stage" aria-hidden="true">
      <MockWindow path="hrp-insight / tim" className="lm-privacy-window is-roles">
        <div className="lm-privacy-inner">
          <PanelHead title="Akses berdasarkan peran" aside="Contoh data" />
          <div className="lm-role-table">
            <div className="lm-role-row is-head"><span>Peran</span><span>Status</span><span>Autentikator</span></div>
            {ROLES.map(row => (
              <div className="lm-role-row" key={row[0]}>
                <span><strong>{row[0]}</strong></span>
                <span><Status value={row[1]} /></span>
                <span><Status value={row[2]} /></span>
              </div>
            ))}
          </div>
          <div className="lm-role-foot"><Users size={12} aria-hidden="true" />3 peran aktif</div>
        </div>
      </MockWindow>
      <MockWindow path="hrp-insight / privasi" className="lm-privacy-window is-settings">
        <div className="lm-privacy-inner">
          <PanelHead title="Penggunaan dan penyimpanan data" aside="Contoh data" />
          <div className="lm-encryption">
            <span className="lm-shield is-small"><LockKeyhole size={15} aria-hidden="true" /></span>
            <span><strong>Enkripsi respons</strong><small>Terenkripsi</small></span>
            <Status value="Terenkripsi" />
          </div>
          <div className="lm-setting-row">
            <span><small>Masa simpan respons (hari)</small></span>
            <span className="lm-setting-value">365</span>
          </div>
          <div className="lm-setting-hint">30–3.650 hari</div>
          <div className="lm-setting-row">
            <span><small>Respons lewat masa simpan</small></span>
            <span className="lm-setting-value">0</span>
          </div>
          <div className="lm-purge">Hapus respons kedaluwarsa</div>
          <div className="lm-audit-head"><History size={12} aria-hidden="true" />Jejak aktivitas</div>
          <ul className="lm-audit">
            <li><span>Publikasi formulir</span><span>08.42</span></li>
            <li><span>Perubahan peran</span><span>Kemarin</span></li>
          </ul>
        </div>
      </MockWindow>
    </div>
  );
}

