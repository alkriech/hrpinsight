'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, FileText, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { api, Action, Blank, PageHead, message } from './app-ui';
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

export function BlogAdmin() {
  const [posts, setPosts] = useState<BlogPost[] | null>(null);
  const [facets, setFacets] = useState<{ categories: Term[]; tags: Term[] }>({ categories: [], tags: [] });
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api('blog/admin/posts');
      setPosts(data.posts ?? []);
      setFacets({ categories: data.categories ?? [], tags: data.tags ?? [] });
      setError('');
    }
    catch (e) { setError(message(e)); }
  }, []);
  // Data is loaded asynchronously after mount; the state updates happen in the promise callbacks.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  const set = (key: keyof FormState, value: string) => setForm(current => ({ ...current, [key]: value }));
  const setTitle = (value: string) => setForm(current => ({
    ...current,
    title: value,
    slug: slugTouched || editing ? current.slug : slugify(value),
  }));

  const startEdit = (post: BlogPost) => {
    setEditing(post);
    setSlugTouched(true);
    setPreview(false);
    setForm({
      title: post.title, slug: post.slug, excerpt: post.excerpt, content_md: post.content_md,
      author: post.author, category: post.category?.name ?? '', tags: post.tags.map(tag => tag.name).join(', '),
      status: post.status, published_at: post.published_at ?? today(),
      cover_media_id: post.cover_url.split('/').pop() ?? '', cover_url: post.cover_url,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const reset = () => {
    setEditing(null); setSlugTouched(false); setPreview(false);
    setForm({ ...blankForm, published_at: today() });
  };

  const upload = async (file: File | undefined, kind: 'cover' | 'content') => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const data = new FormData();
      data.append('file', file);
      if (editing?.id) data.append('post_id', editing.id);
      const result = await api('blog/admin/media', 'POST', data);
      if (kind === 'cover') {
        setForm(current => ({ ...current, cover_media_id: result.id, cover_url: result.url }));
      }
      else {
        const alt = file.name.replace(/\.[^.]+$/, '').replace(/[\[\]]/g, '');
        setForm(current => ({ ...current, content_md: `${current.content_md}\n\n![${alt}](${result.url})\n` }));
      }
      toast.success('Gambar berhasil diunggah.');
    }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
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
        tags: form.tags.split(',').map(tag => tag.trim()).filter(Boolean),
        status,
        published_at: form.published_at,
        cover_media_id: form.cover_media_id || null,
      };
      await api(editing ? `blog/admin/posts/${editing.id}` : 'blog/admin/posts', editing ? 'PUT' : 'POST', payload);
      if (statusOverride) setForm(current => ({ ...current, status: statusOverride }));
      toast.success(status === 'published' ? 'Artikel disimpan dan diterbitkan.' : (editing ? 'Artikel diperbarui.' : 'Artikel dibuat.'));
      reset();
      await load();
    }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  };

  const changeStatus = async (post: BlogPost) => {
    setBusy(true);
    try {
      const status = post.status === 'published' ? 'draft' : 'published';
      await api(`blog/admin/posts/${post.id}/status`, 'POST', { status, published_at: post.published_at ?? today() });
      toast.success(status === 'published' ? 'Artikel diterbitkan.' : 'Artikel ditarik ke draf.');
      await load();
    }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  };

  const remove = async (post: BlogPost) => {
    if (!window.confirm(`Hapus artikel "${post.title}"? Tindakan ini dapat dibatalkan oleh administrator database.`)) return;
    setBusy(true);
    try {
      await api(`blog/admin/posts/${post.id}`, 'DELETE');
      if (editing?.id === post.id) reset();
      toast.success('Artikel dihapus.');
      await load();
    }
    catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  };

  return (
    <div className="stack">
      <PageHead eyebrow="Publikasi" title="Blog HRP" text="Kelola artikel yang tampil di halaman publik /blog.">
        {posts && <Action onClick={() => { reset(); document.getElementById('blog-editor')?.scrollIntoView({ behavior: 'smooth' }); }}><Plus size={16} /> Artikel baru</Action>}
      </PageHead>
      {error && <p className="blog-admin-error" role="alert">{error}</p>}

      <section className="panel" aria-labelledby="blog-list-title">
        <div className="panel-heading">
          <h2 id="blog-list-title">Daftar artikel</h2>
          <small className="muted">{posts ? `${posts.length} artikel` : 'Memuat…'}</small>
        </div>
        {!posts ? <p className="loading-line">Memuat artikel...</p> : posts.length === 0 ? (
          <Blank title="Belum ada artikel" text="Buat artikel pertama untuk ditampilkan di blog publik." icon={FileText} />
        ) : (
          <div className="blog-admin-list">
            {posts.map(post => (
              <article className="blog-admin-row" key={post.id}>
                <div className="blog-admin-row-main">
                  <strong>{post.title}</strong>
                  <small>/{post.slug} · {post.category?.name ?? 'Tanpa kategori'} · {post.reading_minutes} menit baca</small>
                </div>
                <span className={`status status-${post.status === 'published' ? 'published' : post.status === 'archived' ? 'closed' : 'draft'}`}>
                  {post.status === 'published' ? 'Terbit' : post.status === 'archived' ? 'Arsip' : 'Draf'}
                </span>
                <small className="muted">{post.published_at ?? '-'}</small>
                <small className="muted">{new Date(post.updated_at).toLocaleDateString('id-ID')}</small>
                <div className="blog-admin-row-actions">
                  <Action variant="outline" size="sm" onClick={() => startEdit(post)} aria-label={`Ubah ${post.title}`}><Pencil size={14} /> Ubah</Action>
                  <Action variant="outline" size="sm" onClick={() => changeStatus(post)} busy={busy}>
                    {post.status === 'published' ? 'Tarik' : 'Terbitkan'}
                  </Action>
                  {post.status === 'published' && (
                    <Action variant="outline" size="sm" asChild><Link href={`/blog/${post.slug}`} aria-label={`Lihat ${post.title}`}><Eye size={14} /> Lihat</Link></Action>
                  )}
                  <Action variant="destructive" size="sm" onClick={() => remove(post)} busy={busy} aria-label={`Hapus ${post.title}`}><Trash2 size={14} /></Action>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="blog-editor" className="panel" aria-labelledby="blog-editor-title">
        <div className="panel-heading">
          <h2 id="blog-editor-title">{editing ? `Ubah: ${editing.title}` : 'Artikel baru'}</h2>
          {editing && <Action variant="outline" onClick={reset}>Batal mengubah</Action>}
        </div>
        <div className="blog-admin-form">
          <div className="blog-admin-grid">
            <div className="field"><label>Judul<input id="blog-title" value={form.title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="Judul artikel" /></label></div>
            <div className="field"><label>Slug<input id="blog-slug" value={form.slug} onChange={e => { setSlugTouched(true); set('slug', e.target.value); }} maxLength={140} placeholder="slug-artikel" /></label></div>
            <div className="field"><label>Penulis<input id="blog-author" value={form.author} onChange={e => set('author', e.target.value)} maxLength={120} /></label></div>
            <div className="field"><label>Tanggal terbit<input id="blog-date" type="date" value={form.published_at} onChange={e => set('published_at', e.target.value)} /></label></div>
            <div className="field"><label>Kategori<input id="blog-category" list="blog-categories" value={form.category} onChange={e => set('category', e.target.value)} maxLength={100} placeholder="Pilih atau ketik kategori" /></label><datalist id="blog-categories">{facets.categories.map(term => <option key={term.id} value={term.name} />)}</datalist></div>
            <div className="field"><label>Tag (pisahkan dengan koma)<input id="blog-tags" list="blog-tags-list" value={form.tags} onChange={e => set('tags', e.target.value)} placeholder="riset, pelatihan" /></label><datalist id="blog-tags-list">{facets.tags.map(term => <option key={term.id} value={term.name} />)}</datalist></div>
          </div>
          <div className="field"><label>Ringkasan<textarea id="blog-excerpt" value={form.excerpt} onChange={e => set('excerpt', e.target.value)} maxLength={320} rows={3} placeholder="Ringkasan singkat untuk kartu artikel dan SEO." /></label></div>
          <div className="blog-admin-grid">
            <div className="field"><label>Status
              <select id="blog-status" className="blog-admin-select" value={form.status} onChange={e => set('status', e.target.value)}>
                <option value="draft">Draf</option><option value="published">Terbit</option><option value="archived">Arsip</option>
              </select>
            </label></div>
            <div className="field">
              <label>Sampul artikel
                <div className="blog-admin-upload">
                  {form.cover_url ? <img className="blog-admin-cover" src={form.cover_url} alt="Pratinjau sampul" /> : <div className="blog-admin-cover-placeholder">Belum ada sampul</div>}
                  <input id="blog-cover" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => upload(e.target.files?.[0], 'cover')} disabled={busy} />
                </div>
              </label>
            </div>
          </div>
          <div className="field">
            <label htmlFor="blog-content">Isi artikel (Markdown)</label>
            <div className="blog-admin-editor-head">
              <div className="blog-admin-tabs">
                <button type="button" className={`blog-admin-tab${!preview ? ' is-active' : ''}`} onClick={() => setPreview(false)}>Tulis</button>
                <button type="button" className={`blog-admin-tab${preview ? ' is-active' : ''}`} onClick={() => setPreview(true)}>Pratinjau</button>
              </div>
              <label className="action blog-admin-upload-btn" style={{ cursor: 'pointer', margin: 0 }}>
                <Upload size={16} /> Sisipkan gambar
                <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => upload(e.target.files?.[0], 'content')} disabled={busy} />
              </label>
            </div>
            {preview ? (
              <div className="blog-admin-preview" dangerouslySetInnerHTML={{ __html: renderMarkdown(form.content_md) || '<p class="muted">Belum ada konten untuk dipratinjau.</p>' }} />
            ) : (
              <textarea id="blog-content" className="blog-admin-markdown" value={form.content_md} onChange={e => set('content_md', e.target.value)} placeholder={'Tulis artikel dalam format Markdown.\n\n## Subjudul\nParagraf...'} />
            )}
          </div>
          <div className="blog-admin-actions blog-admin-actions-end">
            <Action variant="outline" onClick={reset}>Batal</Action>
            <Action variant="outline" onClick={() => save('published')} busy={busy} disabled={!form.title.trim() || form.content_md.trim().length < 20}>Simpan &amp; terbitkan</Action>
            <Action onClick={() => save()} busy={busy} disabled={!form.title.trim() || form.content_md.trim().length < 20}>
              {editing ? 'Simpan perubahan' : 'Simpan artikel'}
            </Action>
          </div>
        </div>
      </section>
    </div>
  );
}
