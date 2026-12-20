'use client';
/* eslint-disable @typescript-eslint/no-explicit-any -- status payload is untyped JSON from the public endpoint. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, FileText, XCircle } from 'lucide-react';
import { api } from './app-ui';
import { BrandMark } from './brand';
import './public-forms.css';

const LABELS: Record<string,string> = { DIAJUKAN:'Diajukan', DITINJAU:'Ditinjau', DITERIMA:'Diterima', DITOLAK:'Ditolak', DITUGASKAN:'Ditugaskan', DIPROSES:'Diproses', SELESAI:'Selesai' };

export function RequestStatusPage({ token }: { token: string }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => { api('public/request-status/' + encodeURIComponent(token)).then(setData).catch(e => setError(e?.message || 'Status tidak ditemukan.')); }, [token]);
  return (
    <div className="public-page">
      <header className="public-topbar"><BrandMark /><Link href="/" className="public-back">Kembali ke beranda</Link></header>
      <main className="public-main">
        <section className="public-card" aria-labelledby="status-title">
          <div className="public-intro">
            <span className="public-icon"><FileText size={24} aria-hidden="true" /></span>
            <span className="public-eyebrow">Status pengajuan</span>
            <h1 id="status-title">Lacak pengajuan Anda</h1>
            <p>Halaman ini hanya menampilkan status. Simpan tautan ini untuk mengecek perkembangan.</p>
          </div>
          {error && <p className="public-error" role="alert">{error}</p>}
          {!error && !data && <p>Memuat status...</p>}
          {data?.request && (
            <div style={{display:'grid',gap:16}}>
              <div style={{display:'grid',gap:6}}>
                <div><strong>Kode:</strong> {data.request.tracking_code}</div>
                <div><strong>Nama:</strong> {data.request.full_name}</div>
                <div><strong>Instansi:</strong> {data.request.institution_name || '-'}</div>
                <div><strong>Kegiatan:</strong> {data.request.requested_activity}</div>
                <div><strong>Tanggal diminta:</strong> {data.request.preferred_date || '-'}</div>
                <div><strong>Status:</strong> <span className={'status status-' + (data.request.status === 'SELESAI' ? 'published' : data.request.status === 'DITOLAK' ? 'rejected' : 'pending')}>{data.request.status_label || LABELS[data.request.status] || data.request.status}</span></div>
                {data.request.rejection_reason && <div className="public-error" role="note"><strong>Alasan:</strong> {data.request.rejection_reason}</div>}
              </div>
              <div>
                <h2 style={{fontSize:'1rem',margin:'0 0 8px'}}>Riwayat status</h2>
                <div style={{display:'grid',gap:10}}>
                  {(data.events || []).map((ev: any, i: number) => (
                    <div key={i} style={{display:'flex',gap:10,alignItems:'flex-start',padding:'10px 0',borderBottom:'1px solid #edf1f7'}}>
                      <span style={{marginTop:2,color: ev.to_status==='DITOLAK' ? '#a3394a' : ev.to_status==='SELESAI' ? '#2f7d5c' : '#5b6f8f'}}>{ev.to_status==='SELESAI' ? <CheckCircle2 size={16}/> : ev.to_status==='DITOLAK' ? <XCircle size={16}/> : <Clock size={16}/>}</span>
                      <div>
                        <div style={{fontWeight:600}}>{LABELS[ev.to_status] || ev.to_status}</div>
                        {ev.note && <div style={{color:'#566780',fontSize:'.9rem'}}>{ev.note}</div>}
                        <div style={{color:'#7a8798',fontSize:'.8rem'}}>{new Date(ev.created_at).toLocaleString('id-ID')}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
