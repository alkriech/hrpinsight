'use client';
/* eslint-disable @typescript-eslint/no-explicit-any -- request rows are untyped JSON from the workspace API. */
/* eslint-disable @next/next/no-html-link-for-pages -- export anchors target API download routes, not pages. */
/* eslint-disable react-hooks/set-state-in-effect -- initial load follows the existing workspace data-loading pattern. */
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, FileText, Send, UserPlus, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { api, Action, Blank, PageHead, formatDate, message } from './app-ui';

type Req = any;

export function RequestsPage() {
  const [data, setData] = useState<{requests:Req[]; can_manage:boolean; mine:string} | null>(null);
  const [selected, setSelected] = useState<Req | null>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [staffId, setStaffId] = useState('');
  const [linkUrl, setLinkUrl] = useState<Record<string,string>>({});

  const load = useCallback(async () => {
    const d = await api('requests');
    setData(d);
    if (d.can_manage) api('requests/staff').then(r => setStaff(r.staff ?? [])).catch(() => undefined);
    if (selected) {
      const fresh = d.requests.find((r: any) => r.id === selected.id);
      if (fresh) setSelected(fresh);
    }
  }, [selected?.id]);
  useEffect(() => { load().catch(e => toast.error(message(e))); }, []);

  async function act(path: string, body?: any, ok = 'Berhasil.') {
    setBusy(path);
    try { await api(path, 'POST', body); toast.success(ok); await load(); if (selected) { const d = await api('requests/' + selected.id); setSelected(d.request); } }
    catch (e) { toast.error(message(e)); }
    finally { setBusy(''); }
  }

  const list = data?.requests ?? [];
  const mine = list.filter(r => !data?.can_manage ? true : r.assigned_staff_id === data?.mine);
  const shown = data?.can_manage ? list : mine;

  return <div className="stack">
    <PageHead eyebrow="HRP Insight" title="Pengajuan layanan" text={data?.can_manage ? 'Tinjau, terima/tolak, tugaskan staf, dan pantau progres.' : 'Daftar tugas pengajuan yang ditugaskan kepada Anda.'}>
      <Action variant="outline" onClick={() => load().catch(e => toast.error(message(e)))}>Muat ulang</Action>
      {data?.can_manage && <><a className="inline-flex items-center gap-2 text-sm underline" href="/api/requests/export?format=csv">Ekspor CSV</a><a className="inline-flex items-center gap-2 text-sm underline" href="/api/requests/export?format=xlsx">Ekspor XLSX</a></>}
    </PageHead>
    <div style={{display:'grid',gridTemplateColumns:selected ? 'minmax(0,1.1fr) minmax(0,1fr)' : '1fr',gap:16,alignItems:'start'}}>
      <div className="card" style={{padding:0,overflow:'hidden'}}>
        <div style={{padding:'14px 16px',borderBottom:'1px solid #edf1f7',fontWeight:600}}>Daftar pengajuan ({shown.length})</div>
        {shown.length === 0 ? <div style={{padding:20}}><Blank title="Belum ada pengajuan" text="Pengajuan masuk akan tampil di sini." /></div> :
          <div style={{display:'grid'}}>
            {shown.map((r: any) => (
              <button key={r.id} onClick={async ()=>{ const d = await api('requests/'+r.id); setSelected(d.request); }} style={{textAlign:'left',padding:'14px 16px',border:0,borderBottom:'1px solid #edf1f7',background:selected?.id===r.id?'#f5f8ff':'#fff',cursor:'pointer'}}>
                <div style={{display:'flex',justifyContent:'space-between',gap:12}}>
                  <div><div style={{fontWeight:600}}>{r.requested_activity || r.tracking_code}</div><div style={{color:'#66778f',fontSize:'.85rem'}}>{r.full_name} - {r.institution_name || '-'} - {r.tracking_code}</div></div>
                  <span className={'status status-' + (r.status === 'SELESAI' ? 'published' : r.status === 'DITOLAK' ? 'rejected' : 'pending')}>{r.status_label || r.status}</span>
                </div>
                <div style={{color:'#7a8798',fontSize:'.8rem',marginTop:6}}>{formatDate(r.created_at)}{r.assigned_staff_name ? (' - Staf: ' + r.assigned_staff_name) : ''}</div>
              </button>
            ))}
          </div>}
      </div>
      {selected && <div className="card" style={{padding:16,display:'grid',gap:14}}>
        <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'start'}}>
          <div><div className="eyebrow">{selected.tracking_code}</div><h2 style={{margin:'4px 0'}}>{selected.requested_activity}</h2><div style={{color:'#66778f'}}>{selected.full_name} - {selected.institution_name}</div></div>
          <span className={'status status-' + (selected.status === 'SELESAI' ? 'published' : selected.status === 'DITOLAK' ? 'rejected' : 'pending')}>{selected.status_label || selected.status}</span>
        </div>
        <div style={{display:'grid',gap:6,fontSize:'.92rem'}}>
          <div><strong>Email:</strong> {selected.email || '-'} | <strong>WhatsApp:</strong> {selected.whatsapp || '-'}</div>
          <div><strong>Jabatan/Asal:</strong> {selected.position || '-'} / {selected.institution_origin || '-'}</div>
          <div><strong>Tanggal diminta:</strong> {selected.preferred_date || '-'} | <strong>Peserta:</strong> {selected.participant_count ?? '-'}</div>
          <div><strong>Audiens:</strong> {selected.audience || '-'}</div>
          <div><strong>Tujuan umum:</strong> {selected.general_purpose}</div>
          <div><strong>Tujuan spesifik:</strong> {selected.specific_purpose}</div>
          <div><strong>Ekspektasi:</strong> {selected.expectations}</div>
          <div><strong>Kontak HRP:</strong> {selected.hrp_contact || '-'} | <strong>Penanda tangan:</strong> {selected.signature_name || '-'}</div>
          <div><strong>Layanan:</strong> {(selected.service_types||[]).join(', ') || '-'}</div>
        </div>
        <div>
          <strong>Berkas</strong>
          <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}>
            {(selected.files||[]).length === 0 ? <span style={{color:'#7a8798'}}>Tidak ada berkas.</span> : (selected.files||[]).map((f:any)=>(<a key={f.id} className="inline-flex items-center gap-1 underline text-sm" href={`/api/requests/${selected.id}/file/${f.id}`} target="_blank" rel="noreferrer"><FileText size={14}/>{f.kind}: {f.filename}</a>))}
          </div>
        </div>
        {data?.can_manage && <div style={{display:'grid',gap:10,borderTop:'1px solid #edf1f7',paddingTop:12}}>
          <strong>Tindakan HODE/Admin</strong>
          <label className="field"><span>Catatan</span><textarea className="w-full border rounded-md p-2" rows={3} value={note} onChange={e=>setNote(e.target.value)} /></label>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
            <Action size="sm" variant="outline" busy={busy===`requests/${selected.id}/review`} onClick={()=>act(`requests/${selected.id}/review`, {note}, 'Ditandai ditinjau.')}>Tandai ditinjau</Action>
            <Action size="sm" busy={busy===`requests/${selected.id}/accept`} onClick={()=>act(`requests/${selected.id}/accept`, {note}, 'Pengajuan diterima.')}>Terima</Action>
          </div>
          <label className="field"><span>Alasan penolakan (wajib saat menolak)</span><textarea className="w-full border rounded-md p-2" rows={2} value={rejectReason} onChange={e=>setRejectReason(e.target.value)} /></label>
          <div><Action size="sm" variant="destructive" busy={busy===`requests/${selected.id}/reject`} onClick={()=>act(`requests/${selected.id}/reject`, {reason: rejectReason}, 'Pengajuan ditolak.')}><XCircle size={14}/>Tolak</Action></div>
          <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'end'}}>
            <label className="field" style={{minWidth:220}}><span>Tugaskan ke staf</span>
              <select className="w-full border rounded-md p-2" value={staffId} onChange={e=>setStaffId(e.target.value)}>
                <option value="">Pilih staf...</option>
                {staff.map((s:any)=><option key={s.id} value={s.id}>{s.name} ({s.username})</option>)}
              </select>
            </label>
            <Action size="sm" variant="outline" busy={busy===`requests/${selected.id}/assign`} onClick={()=>act(`requests/${selected.id}/assign`, {staff_id: staffId, note}, 'Staf ditugaskan.')}><UserPlus size={14}/>Tugaskan</Action>
          </div>
        </div>}
        <div style={{display:'grid',gap:10,borderTop:'1px solid #edf1f7',paddingTop:12}}>
          <strong>Item layanan</strong>
          {(selected.items||[]).length === 0 ? <span style={{color:'#7a8798'}}>Belum ada item.</span> : (selected.items||[]).map((item:any)=>(
            <div key={item.id} style={{border:'1px solid #edf1f7',borderRadius:10,padding:12,display:'grid',gap:8}}>
              <div style={{display:'flex',justifyContent:'space-between',gap:8}}><span>{item.name}</span><span className={'status status-' + (item.status==='DONE'?'published':item.status==='SENT'?'pending':'draft')}>{item.status}</span></div>
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                <input className="border rounded-md p-2" style={{flex:1,minWidth:180}} placeholder="Tautan form/laporan (https://...)" value={linkUrl[item.id] ?? item.link_url ?? ''} onChange={e=>setLinkUrl(v=>({...v,[item.id]:e.target.value}))} />
                <Action size="sm" variant="outline" busy={busy===`requests/${selected.id}/items/${item.id}/send`} onClick={()=>act(`requests/${selected.id}/items/${item.id}`, {action:'send_link', link_url: linkUrl[item.id] ?? item.link_url ?? ''}, 'Tautan dicatat.')}><Send size={14}/>Catat tautan</Action>
                {(linkUrl[item.id] || item.link_url) && <>
                  <a className="inline-flex items-center gap-1 underline text-sm" href={linkUrl[item.id] || item.link_url} target="_blank" rel="noreferrer"><ExternalLink size={14}/>Buka</a>
                  <button type="button" className="text-sm underline" onClick={()=>{navigator.clipboard?.writeText(linkUrl[item.id] || item.link_url); toast.success('Tautan disalin.');}}>Salin</button>
                  <a className="text-sm underline" href={`https://wa.me/?text=${encodeURIComponent('Tautan ' + item.name + ': ' + (linkUrl[item.id] || item.link_url))}`} target="_blank" rel="noreferrer">WhatsApp</a>
                  <a className="text-sm underline" href={`mailto:?subject=${encodeURIComponent('Tautan ' + item.name)}&body=${encodeURIComponent('Berikut tautan ' + item.name + ': ' + (linkUrl[item.id] || item.link_url))}`}>Email</a>
                </>}
                <Action size="sm" busy={busy===`requests/${selected.id}/items/${item.id}/done`} onClick={()=>act(`requests/${selected.id}/items/${item.id}`, {action:'complete'}, 'Item selesai.')}><CheckCircle2 size={14}/>Selesai</Action>
              </div>
            </div>
          ))}
        </div>
        <div style={{display:'grid',gap:8,borderTop:'1px solid #edf1f7',paddingTop:12}}>
          <strong>Riwayat</strong>
          {(selected.events||[]).map((ev:any,i:number)=>(<div key={i} style={{fontSize:'.86rem',color:'#566780'}}><strong>{ev.to_status}</strong> - {ev.actor_name || 'Sistem'} - {formatDate(ev.created_at)} {ev.note ? ('- ' + ev.note) : ''}</div>))}
        </div>
      </div>}
    </div>
  </div>;
}
