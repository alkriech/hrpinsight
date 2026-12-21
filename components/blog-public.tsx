'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Copy, Link2, Search, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, message } from './app-ui';
import { renderMarkdown } from '@/lib/markdown';
import './blog.css';

export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  author: string;
  cover_url: string;
  status: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  reading_minutes: number;
  category: { name: string; slug: string } | null;
  tags: { name: string; slug: string }[];
};

type ListData = {
  posts: BlogPost[];
  total: number;
  page: number;
  pages: number;
  categories: { name: string; slug: string }[];
  tags: { name: string; slug: string }[];
};

const dateLabel = (value: string | null) => value
  ? new Date(`${value}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  : '';

function PostCard({ post }: { post: BlogPost }) {
  return (
    <article className="blog-card">
      <Link className="blog-card-media" href={`/blog/${post.slug}`} aria-label={`Baca ${post.title}`}>
        {post.cover_url
          ? <img src={post.cover_url} alt="" loading="lazy" />
          : <span className="blog-card-placeholder" aria-hidden="true">HRP</span>}
      </Link>
      <div className="blog-card-body">
        <div className="blog-card-meta-top">
          {post.category && <span className="blog-badge">{post.category.name}</span>}
          <span><CalendarDays size={14} aria-hidden="true" />{dateLabel(post.published_at)}</span>
        </div>
        <h2><Link href={`/blog/${post.slug}`}>{post.title}</Link></h2>
        <p>{post.excerpt || 'Baca cerita riset dan catatan lapangan dari tim HRP.'}</p>
        <div className="blog-card-foot">
          <span>{post.author}</span>
          <span><Clock3 size={14} aria-hidden="true" />{post.reading_minutes} menit baca</span>
        </div>
      </div>
    </article>
  );
}

export function BlogList({ initialSearch = '', initialTag = '' }: { initialSearch?: string; initialTag?: string }) {
  const [search, setSearch] = useState(initialSearch);
  const [query, setQuery] = useState(initialSearch);
  const [category, setCategory] = useState('');
  const [tag, setTag] = useState(initialTag);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const timeout = window.setTimeout(() => setQuery(search.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), limit: '9' });
    if (query) params.set('q', query);
    if (category) params.set('category', category);
    if (tag) params.set('tag', tag);
    api('blog?' + params.toString(), 'GET', undefined, undefined, controller.signal)
      .then((result: ListData) => { if (active) { setData(result); setError(''); } })
      .catch((e: unknown) => {
        if (active && !controller.signal.aborted) { setError(message(e)); setData(null); }
      });
    return () => { active = false; controller.abort(); };
  }, [query, category, tag, page]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setQuery(search.trim());
    setPage(1);
  };

  const selectCategory = (value: string) => { setCategory(value); setPage(1); };
  const selectTag = (value: string) => { setTag(value); setPage(1); };

  return (
    <div className="blog-page-inner">
      <header className="blog-page-heading">
        <span className="landing-eyebrow">Cerita dari lapangan</span>
        <h1>Blog <em>HRP</em></h1>
        <p>Catatan riset, refleksi kegiatan, dan gagasan yang tumbuh dari pertanyaan lapangan.</p>
      </header>

      <section className="blog-filters" aria-label="Filter artikel">
        <form className="blog-search" onSubmit={submit} role="search">
          <label className="sr-only" htmlFor="blog-search">Cari artikel</label>
          <Search size={18} aria-hidden="true" />
          <input
            id="blog-search"
            type="search"
            value={search}
            placeholder="Cari judul, ringkasan, atau isi artikel"
            onChange={event => setSearch(event.target.value)}
          />
          <button type="submit">Cari</button>
        </form>
        <div className="blog-filter-row">
          <label>
            Kategori
            <select value={category} onChange={event => selectCategory(event.target.value)}>
              <option value="">Semua kategori</option>
              {(data?.categories ?? []).map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </label>
          <label>
            Tag
            <select value={tag} onChange={event => selectTag(event.target.value)}>
              <option value="">Semua tag</option>
              {(data?.tags ?? []).map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
            </select>
          </label>
        </div>
        {!!data && <p className="blog-result-count" role="status">{data.total} artikel ditemukan</p>}
      </section>

      {error && <p className="blog-error" role="alert">{error}</p>}
      {!data && !error && <div className="blog-grid" aria-busy="true">{[1, 2, 3].map(key => <div className="blog-card blog-skeleton" key={key} />)}</div>}
      {data && data.posts.length === 0 && (
        <div className="blog-empty">
          <h2>Belum ada artikel yang cocok</h2>
          <p>Coba kata kunci lain atau hapus filter yang aktif.</p>
          <button type="button" onClick={() => { setSearch(''); setQuery(''); setCategory(''); setTag(''); setPage(1); }}>Hapus filter</button>
        </div>
      )}
      {data && data.posts.length > 0 && (
        <>
          <div className="blog-grid">{data.posts.map(post => <PostCard key={post.id} post={post} />)}</div>
          {data.pages > 1 && (
            <nav className="blog-pagination" aria-label="Halaman artikel">
              <button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Sebelumnya</button>
              {Array.from({ length: data.pages }, (_, index) => index + 1).map(value => (
                <button
                  type="button"
                  key={value}
                  className={value === page ? 'is-current' : ''}
                  aria-current={value === page ? 'page' : undefined}
                  onClick={() => setPage(value)}
                >{value}</button>
              ))}
              <button type="button" disabled={page >= data.pages} onClick={() => setPage(value => value + 1)}>Berikutnya</button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

export function BlogPostView({ post, related }: { post: BlogPost; related: BlogPost[] }) {
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Tautan artikel disalin.');
    }
    catch {
      toast.error('Tautan tidak dapat disalin. Salin dari bilah alamat.');
    }
  }, []);
  const shareText = encodeURIComponent(`${post.title} — ${post.excerpt || 'Artikel HRP'}`);
  const shareWhatsApp = useCallback(() => {
    const url = `https://wa.me/?text=${shareText}%20${encodeURIComponent(window.location.href)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }, [shareText]);

  return (
    <article className="blog-post">
      <div className="blog-page-inner">
        <Link className="blog-back" href="/blog"><ArrowLeft size={16} aria-hidden="true" /> Kembali ke blog</Link>
        <header className="blog-post-head">
          {post.category && <span className="blog-badge">{post.category.name}</span>}
          <h1>{post.title}</h1>
          {post.excerpt && <p className="blog-post-lead">{post.excerpt}</p>}
          <div className="blog-post-meta">
            <span>Oleh {post.author}</span>
            <span><CalendarDays size={15} aria-hidden="true" />{dateLabel(post.published_at)}</span>
            <span><Clock3 size={15} aria-hidden="true" />{post.reading_minutes} menit baca</span>
          </div>
          <div className="blog-share" aria-label="Bagikan artikel">
            <button type="button" onClick={copy}><Copy size={16} aria-hidden="true" /> Salin tautan</button>
            <button type="button" onClick={shareWhatsApp}>
              <Share2 size={16} aria-hidden="true" /> Bagikan via WhatsApp
            </button>
          </div>
        </header>

        {post.cover_url && (
          <figure className="blog-post-cover">
            <img src={post.cover_url} alt="" />
          </figure>
        )}

        <div className="blog-prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(post.content_md) }} />

        {post.tags.length > 0 && (
          <footer className="blog-post-tags" aria-label="Tag artikel">
            {post.tags.map(item => (
              <Link key={item.slug} href={`/blog?tag=${item.slug}`}>#{item.name}</Link>
            ))}
          </footer>
        )}

        {related.length > 0 && (
          <section className="blog-related" aria-labelledby="blog-related-title">
            <h2 id="blog-related-title">Baca juga</h2>
            <div className="blog-related-grid">
              {related.map(item => (
                <Link href={`/blog/${item.slug}`} key={item.id}>
                  <span>{item.category?.name ?? 'Artikel'}</span>
                  <strong>{item.title}</strong>
                  <small><Link2 size={13} aria-hidden="true" /> Lihat artikel <ArrowRight size={13} aria-hidden="true" /></small>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
