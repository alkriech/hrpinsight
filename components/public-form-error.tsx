'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { Action } from './app-ui';
import './public-forms.css';

export function PublicFormError({ error, reset, title }: {
  error: Error & { digest?: string };
  reset: () => void;
  title: string;
}) {
  useEffect(() => {
    console.error('HRP public form render failed:', error);
  }, [error]);
  return (
    <main className="public-page">
      <section className="public-main">
        <div className="public-card" role="alert">
          <div className="public-intro">
            <span className="public-icon"><RefreshCw size={24} aria-hidden="true" /></span>
            <span className="public-eyebrow">Halaman tidak dapat ditampilkan</span>
            <h1 id="public-title">{title}</h1>
            <p>Formulir mengalami kendala saat dimuat. Data yang sudah Anda isi belum dikirim. Muat ulang halaman untuk mencoba lagi.</p>
          </div>
          <div className="public-actions">
            <Action onClick={reset}>Muat ulang formulir</Action>
            <Action variant="outline" asChild><Link href="/">Kembali ke beranda</Link></Action>
          </div>
        </div>
      </section>
    </main>
  );
}
