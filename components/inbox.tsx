'use client';

import { useCallback, useEffect, useState } from 'react';
import { Building2, CalendarDays, CheckCircle2, Inbox, Mail, MessageSquare, RotateCcw, Trash2, Users } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { api, Action, Blank, PageHead, formatDate, message, useGate } from './app-ui';
import { toast } from 'sonner';
import './inbox.css';

type RequestItem = {
  id: string; name: string; unit: string; position: string; contact: string; topic: string;
  participant_count: number | null; preferred_date: string; reason: string;
  status: 'new' | 'handled'; handled_by_name: string | null; handled_at: string | null; created_at: string;
};
type FeedbackItem = {
  id: string; name: string; contact: string; training: string; message: string;
  status: 'new' | 'handled'; handled_by_name: string | null; handled_at: string | null; created_at: string;
};

const contactLink = (value: string) => {
  const text = value.trim();
  if (!text) return null;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return { href: 'mailto:' + text, label: text };
  const digits = text.replace(/[^\d+]/g, '');
  if (digits.replace(/\D/g, '').length >= 8) {
    const wa = digits.replace(/^\+/, '').replace(/^0/, '62');
    return { href: 'https://wa.me/' + wa, label: text, external: true };
  }
  return null;
};

function StatusBadge({ status }: { status: 'new' | 'handled' }) {
  return <span className={'status ' + (status === 'handled' ? 'status-published' : 'status-pending')}>{status === 'handled' ? 'Selesai' : 'Baru'}</span>;
}

function Contact({ value }: { value: string }) {
  if (!value) return null;
  const link = contactLink(value);
  return <span className="inbox-contact"><Mail size={14} aria-hidden="true" />{link ? <a href={link.href} target={link.external ? '_blank' : undefined} rel={link.external ? 'noopener noreferrer' : undefined}>{link.label}</a> : value}</span>;
}

function Empty({ kind }: { kind: string }) {
  return <Blank icon={Inbox} title={'Belum ada ' + kind} text="Kiriman baru dari halaman publik akan muncul di sini." />;
}

export function InboxPage() {
  const gate = useGate();
  const [data, setData] = useState<{ requests: RequestItem[]; feedback: FeedbackItem[] } | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('request');
  const [busy, setBusy] = useState('');

  const load = useCallback(() => api('inbox').then(setData).catch(e => setError(message(e))), []);
  useEffect(() => { load(); }, [load]);

  const requests = data?.requests ?? [];
  const feedback = data?.feedback ?? [];
  const pendingRequests = requests.filter(r => r.status === 'new').length;
  const pendingFeedback = feedback.filter(f => f.status === 'new').length;

  async function update(kind: 'request' | 'feedback', item: RequestItem | FeedbackItem, status: 'new' | 'handled') {
    setBusy(kind + ':' + item.id);
    try {
      await api('inbox/' + kind + '/' + item.id, 'PUT', { status });
      toast.success(status === 'handled' ? 'Ditandai selesai.' : 'Dibuka kembali.');
      await load();
    } catch (e) {
      toast.error(message(e));
    } finally {
      setBusy('');
    }
  }

  function remove(kind: 'request' | 'feedback', item: RequestItem | FeedbackItem) {
    gate.confirm('Hapus ' + (kind === 'request' ? 'pengajuan' : 'masukan') + ' ini?', 'Data akan dihapus permanen dari kotak masuk.', async () => {
      await api('inbox/' + kind + '/' + item.id, 'DELETE');
      toast.success('Data dihapus.');
      await load();
    });
  }

  const actions = (kind: 'request' | 'feedback', item: RequestItem | FeedbackItem) => (
    <div className="inbox-actions">
      {item.status === 'new' ? (
        <Action busy={busy === kind + ':' + item.id} onClick={() => update(kind, item, 'handled')}><CheckCircle2 size={16} /> Tandai selesai</Action>
      ) : (
        <Action variant="outline" busy={busy === kind + ':' + item.id} onClick={() => update(kind, item, 'new')}><RotateCcw size={16} /> Buka kembali</Action>
      )}
      <Action variant="outline" onClick={() => remove(kind, item)}><Trash2 size={16} /> Hapus</Action>
    </div>
  );

  const meta = (item: RequestItem | FeedbackItem) => (
    <div className="inbox-meta">
      <span><CalendarDays size={14} aria-hidden="true" />{formatDate(item.created_at)}</span>
      {'unit' in item && item.unit && <span><Building2 size={14} aria-hidden="true" />{item.unit}</span>}
      {'participant_count' in item && item.participant_count ? <span><Users size={14} aria-hidden="true" />{item.participant_count} peserta</span> : null}
      {'preferred_date' in item && item.preferred_date ? <span><CalendarDays size={14} aria-hidden="true" />Usulan {formatDate(item.preferred_date)}</span> : null}
      {'contact' in item && item.contact ? <Contact value={item.contact} /> : null}
    </div>
  );

  return <>
    <PageHead title="Ajuan publik" text="Pengajuan kegiatan dan saran/masukan yang dikirim melalui halaman publik.">
      <Action variant="outline" onClick={load}><RotateCcw size={16} /> Muat ulang</Action>
    </PageHead>
    {error && <p className="error-box">{error}</p>}
    {!data ? null : (
      <Tabs value={tab} onValueChange={setTab} className="content-tabs">
        <TabsList variant="line">
          <TabsTrigger value="request">Pengajuan kegiatan <span className="count-badge">{requests.filter(r => r.status === 'new').length}</span></TabsTrigger>
          <TabsTrigger value="feedback">Saran &amp; masukan <span className="count-badge">{feedback.filter(f => f.status === 'new').length}</span></TabsTrigger>
        </TabsList>
        <TabsContent value="request">
          <div className="inbox-summary"><span>{requests.length} pengajuan</span><span>{pendingRequests} belum ditangani</span></div>
          {!requests.length ? <Empty kind="pengajuan kegiatan" /> : <div className="inbox-list">
            {requests.map(item => <article key={item.id} className={'panel padded inbox-item' + (item.status === 'new' ? ' inbox-item-new' : '')}>
              <header>
                <div>
                  <span className="eyebrow">PENGAJUAN KEGIATAN</span>
                  <h3>{item.topic}</h3>
                  <p className="muted"><strong>{item.name}</strong>{item.position ? ' · ' + item.position : ''}</p>
                </div>
                <StatusBadge status={item.status} />
              </header>
              {meta(item)}
              <p className="inbox-message">{item.reason}</p>
              <footer>
                {item.status === 'handled' && <span className="inbox-handled">Ditangani {item.handled_by_name ?? 'petugas'}{item.handled_at ? ' · ' + formatDate(item.handled_at) : ''}</span>}
                {actions('request', item)}
              </footer>
            </article>)}
          </div>}
        </TabsContent>
        <TabsContent value="feedback">
          <div className="inbox-summary"><span>{feedback.length} masukan</span><span>{pendingFeedback} belum ditangani</span></div>
          {!feedback.length ? <Empty kind="saran atau masukan" /> : <div className="inbox-list">
            {feedback.map(item => <article key={item.id} className={'panel padded inbox-item' + (item.status === 'new' ? ' inbox-item-new' : '')}>
              <header>
                <div>
                  <span className="eyebrow">SARAN &amp; MASUKAN</span>
                  <h3>{item.training || 'Masukan umum'}</h3>
                  <p className="muted"><strong>{item.name || 'Tanpa nama'}</strong></p>
                </div>
                <StatusBadge status={item.status} />
              </header>
              {meta(item)}
              <p className="inbox-message">{item.message}</p>
              <footer>
                {item.status === 'handled' && <span className="inbox-handled">Ditangani {item.handled_by_name ?? 'petugas'}{item.handled_at ? ' · ' + formatDate(item.handled_at) : ''}</span>}
                {actions('feedback', item)}
              </footer>
            </article>)}
          </div>}
        </TabsContent>
      </Tabs>
    )}
  </>;
}
