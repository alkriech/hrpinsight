'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, FileText, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { api, Action, Blank, Field, PageHead, message } from './app-ui';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { renderMarkdown } from '@/lib/markdown';
import { slugify } from '@/lib/blog';
import './blog-admin.css';

type BlogPost = {
  id: string; slug: string; title: string; excerpt: string; content_md: string;
  author: string; cover_url: string; status: string; published_at: string | null;
  updated_at: string; reading_minutes: number;
  category: { name: string; slug: string } | null;
  tags: { name: string; slug: string }[];
};
type Term = { id: string; name: string; slug: string };
type FormState = {
  title: string; slug: string; excerpt: string; content_md: string; author: string;
  category: string; tags: string; status: string; published_at: string;
  cover_media_id: string; cover_url: string;
};

const today = () => new Date().toISOString().slice(0, 10);
const blankForm: FormState = {
  title: '', slug: '', excerpt: '', content_md: '', author: 'Tim HRP',
  category: '', tags: '', status: 'draft', published_at: today(),
  cover_media_id: '', cover_url: '',
};

function statusLabel(status: string) {
  if (status === 'published') return 'Terbit';
  if (status === 'archived') return 'Arsip';
  return 'Draf';
}
function statusClass(status: string) {
  if (status === 'published') return 'published';
  if (status === 'archived') return 'closed';
  return 'draft';
}
function formatDate(value: string | null | undefined) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function BlogAdmin() {
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [facets, setFacets] = useState<{ categories: Term[]; tags: Term[] }>({ categories: [], tags: [] });
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<FormState>(blankForm);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);

  const load = useCallback(async () => {
    try {
      const [postData, catData, tagData] = await Promise.all([
        api('blog/admin/posts'),
        api('blog/admin/categories'),
        api('blog/admin/tags'),
      ]);
      setPosts(postData.posts ?? []);
      setFacets({ categories: catData.categories ?? [], tags: tagData.tags ?? [] });
      setError('');
    } catch (e) {
      setError(message(e));
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load, same pattern as other workspace pages
  useEffect(() => { void load(); }, [load]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };
  const setTitle = (value: string) => {
    setForm((current) => ({ ...current, title: value, slug: slugTouched ? current.slug : slugify(value) }));
  };
  const reset = () => {
    setEditing(null);
    setForm(blankForm);
    setSlugTouched(false);
    setPreview(false);
    setError('');
  };
  const startEdit = (post: BlogPost) => {
    setEditing(post);
    setSlugTouched(true);
    setForm({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content_md: post.content_md,
      author: post.author,
      category: post.category?.name ?? '',
      tags: post.tags.map((tag) => tag.name).join(', '),
      status: post.status,
      published_at: post.published_at ?? today(),
      cover_media_id: '',
      cover_url: post.cover_url,
    });
    document.getElementById('blog-editor')?.scrollIntoView({ behavior: 'smooth' });
  };

  const upload = async (file: File | undefined, kind: 'cover' | 'content') => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      body.append('file', file);
      const response = await fetch('/api/blog/admin/upload', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'X-Hrportal-Request': '1' },
        body,
      });
      const data = await response.json().catch(() => ({} as { ok?: boolean; url?: string; id?: string; error?: string }));
      if (!response.ok || !data.ok) throw new Error(data.error || 'Gagal mengunggah gambar.');
      if (kind === 'cover') {
        setForm((current) => ({ ...current, cover_media_id: String(data.id || ''), cover_url: String(data.url || '') }));
      } else {
        const markdown = `![${file.name.replace(/\.[^.]+$/, '')}](${data.url})`;
        setForm((current) => ({ ...current, content_md: current.content_md ? `${current.content_md}\n\n${markdown}` : markdown }));
      }
      toast.success('Gambar diunggah.');
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async (statusOverride?: string) => {
    setBusy(true);
    setError('');
    try {
      const status = statusOverride ?? form.status;
      const payload = {
        title: form.title,
        slug: form.slug || slugify(form.title),
        excerpt: form.excerpt,
        content_md: form.content_md,
        author: form.author,
        category: form.category,
        tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
        status,
        published_at: form.published_at,
        cover_media_id: form.cover_media_id || null,
      };
      await api(editing ? `blog/admin/posts/${editing.id}` : 'blog/admin/posts', editing ? 'PUT' : 'POST', payload);
      if (statusOverride) setForm((current) => ({ ...current, status: statusOverride }));
      toast.success(status === 'published' ? 'Artikel disimpan dan diterbitkan.' : (editing ? 'Artikel diperbarui.' : 'Artikel dibuat.'));
      reset();
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (post: BlogPost) => {
    setBusy(true);
    try {
      const status = post.status === 'published' ? 'draft' : 'published';
      await api(`blog/admin/posts/${post.id}/status`, 'POST', { status, published_at: post.published_at ?? today() });
      toast.success(status === 'published' ? 'Artikel diterbitkan.' : 'Artikel ditarik ke draf.');
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (post: BlogPost) => {
    if (!window.confirm(`Hapus artikel "${post.title}"? Tindakan ini dapat dibatalkan oleh administrator database.`)) return;
    setBusy(true);
    try {
      await api(`blog/admin/posts/${post.id}`, 'DELETE');
      if (editing?.id === post.id) reset();
      toast.success('Artikel dihapus.');
      await load();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const filtered = (posts ?? []).filter((post) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${post.title} ${post.slug} ${post.category?.name ?? ''}`.toLowerCase().includes(needle);
  });

  return (
    <div className="stack">
      <PageHead eyebrow="Publikasi" title="Blog HRP" text="Kelola artikel yang tampil di halaman publik /blog.">
        <Action onClick={() => { reset(); document.getElementById('blog-editor')?.scrollIntoView({ behavior: 'smooth' }); }}>
          <Plus size={16} /> Artikel baru
        </Action>
      </PageHead>

      {error && <p className="error-box" role="alert">{error}</p>}

      <section className="panel">
        <div className="filter-bar">
          <div className="search-field">
            <Search size={17} />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Cari artikel" placeholder="Cari judul atau slug..." />
          </div>
          <span className="filter-count">{filtered.length} artikel</span>
        </div>

        {!posts ? null : filtered.length === 0 ? (
          <Blank title={posts.length ? 'Tidak ada artikel yang cocok' : 'Belum ada artikel'} text={posts.length ? 'Coba kata kunci lain.' : 'Buat artikel pertama untuk ditampilkan di blog publik.'} icon={FileText} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Artikel</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Terbit</TableHead>
                <TableHead>Diperbarui</TableHead>
                <TableHead>Tindakan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((post) => (
                <TableRow key={post.id}>
                  <TableCell>
                    <div className="blog-admin-article-cell">
                      <strong>{post.title}</strong>
                      <small>/{post.slug} · {post.category?.name ?? 'Tanpa kategori'} · {post.reading_minutes} menit baca</small>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className={`status status-${statusClass(post.status)}`}>{statusLabel(post.status)}</span>
                  </TableCell>
                  <TableCell>{post.published_at ?? '-'}</TableCell>
                  <TableCell>{formatDate(post.updated_at)}</TableCell>
                  <TableCell>
                    <div className="table-actions">
                      <Action variant="ghost" size="sm" onClick={() => startEdit(post)} aria-label={`Ubah ${post.title}`}>
                        <Pencil size={15} /> Ubah
                      </Action>
                      <Action variant="ghost" size="sm" onClick={() => changeStatus(post)} busy={busy}>
                        {post.status === 'published' ? 'Tarik' : 'Terbitkan'}
                      </Action>
                      {post.status === 'published' && (
                        <Action variant="ghost" size="sm" asChild>
                          <Link href={`/blog/${post.slug}`} aria-label={`Lihat ${post.title}`} target="_blank">
                            <Eye size={15} /> Lihat
                          </Link>
                        </Action>
                      )}
                      <button type="button" className="icon-button" aria-label={`Hapus ${post.title}`} title="Hapus" onClick={() => remove(post)}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      <section id="blog-editor" className="panel padded stack" aria-labelledby="blog-editor-title">
        <div className="panel-heading">
          <h2 id="blog-editor-title">{editing ? `Ubah artikel: ${editing.title}` : 'Artikel baru'}</h2>
          {editing && <Action variant="outline" onClick={reset}>Batal mengubah</Action>}
        </div>

        <div className="form-grid">
          <Field label="Judul"><Input id="blog-title" value={form.title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Judul artikel" /></Field>
          <Field label="Slug"><Input id="blog-slug" value={form.slug} onChange={(e) => { setSlugTouched(true); set('slug', e.target.value); }} maxLength={140} placeholder="slug-artikel" /></Field>
          <Field label="Penulis"><Input id="blog-author" value={form.author} onChange={(e) => set('author', e.target.value)} maxLength={120} /></Field>
          <Field label="Tanggal terbit"><Input id="blog-date" type="date" value={form.published_at} onChange={(e) => set('published_at', e.target.value)} /></Field>
          <Field label="Kategori">
            <Input id="blog-category" list="blog-categories" value={form.category} onChange={(e) => set('category', e.target.value)} maxLength={100} placeholder="Pilih atau ketik kategori" />
            <datalist id="blog-categories">{facets.categories.map((term) => <option key={term.id} value={term.name} />)}</datalist>
          </Field>
          <Field label="Tag (pisahkan dengan koma)">
            <Input id="blog-tags" list="blog-tags-list" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="riset, pelatihan" />
            <datalist id="blog-tags-list">{facets.tags.map((term) => <option key={term.id} value={term.name} />)}</datalist>
          </Field>
          <Field label="Status">
            <select className="blog-admin-select" id="blog-status" value={form.status} onChange={(e) => set('status', e.target.value)}>
              <option value="draft">Draf</option>
              <option value="published">Terbit</option>
              <option value="archived">Arsip</option>
            </select>
          </Field>
          <Field label="Sampul artikel">
            <div className="blog-admin-upload">
              {form.cover_url
                ? <img className="blog-admin-cover" src={form.cover_url} alt="Pratinjau sampul" />
                : <div className="blog-admin-cover-placeholder">Belum ada sampul</div>}
              <input id="blog-cover" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => upload(e.target.files?.[0], 'cover')} disabled={busy} />
            </div>
          </Field>
          <div className="field span-2">
            <label htmlFor="blog-excerpt">Ringkasan</label>
            <Textarea id="blog-excerpt" value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)} maxLength={320} rows={3} placeholder="Ringkasan singkat untuk kartu artikel dan SEO." />
          </div>
          <div className="field span-2">
            <div className="blog-admin-editor-head">
              <label htmlFor="blog-content">Isi artikel (Markdown)</label>
              <div className="blog-admin-editor-tools">
                <Action variant={preview ? 'outline' : 'default'} size="sm" onClick={() => setPreview(false)}>Tulis</Action>
                <Action variant={preview ? 'default' : 'outline'} size="sm" onClick={() => setPreview(true)}>Pratinjau</Action>
                <label className="action blog-admin-upload-btn" data-variant="outline" style={{ cursor: 'pointer' }}>
                  <Upload size={15} /> Sisipkan gambar
                  <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => upload(e.target.files?.[0], 'content')} disabled={busy} />
                </label>
              </div>
            </div>
            {preview ? (
              <div className="blog-admin-preview" dangerouslySetInnerHTML={{ __html: renderMarkdown(form.content_md) || '<p class="muted">Belum ada konten untuk dipratinjau.</p>' }} />
            ) : (
              <Textarea id="blog-content" className="blog-admin-markdown" value={form.content_md} onChange={(e) => set('content_md', e.target.value)} rows={14} placeholder={'Tulis artikel dalam format Markdown.\n\n## Subjudul\nParagraf...'} />
            )}
          </div>
        </div>

        <div className="dialog-actions">
          {editing && <Action variant="ghost" onClick={reset}>Batal</Action>}
          <Action variant="outline" onClick={() => save('published')} busy={busy} disabled={!form.title.trim() || form.content_md.trim().length < 20}>Simpan &amp; terbitkan</Action>
          <Action onClick={() => save()} busy={busy} disabled={!form.title.trim() || form.content_md.trim().length < 20}>
            {editing ? 'Simpan perubahan' : 'Simpan artikel'}
          </Action>
        </div>
      </section>
    </div>
  );
}
