import React, { useState, useEffect, useCallback } from 'react';
import { Search, Trash2, Edit2, Camera, Clock, X } from 'lucide-react';

function fmt(s) { const h=Math.floor(s/3600),m=Math.floor((s%3600)/60); return h>0?`${h}h ${m}m`:`${m}m`; }
function fmtCur(a,c='USD'){ try{return new Intl.NumberFormat('en-US',{style:'currency',currency:c,minimumFractionDigits:2}).format(a);}catch{return`$${(a||0).toFixed(2)}`;} }
function fmtDate(iso){ return new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); }
function fmtTime(iso){ return new Date(iso).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); }
function toLocal(iso){ if(!iso)return''; const d=new Date(iso); const p=n=>String(n).padStart(2,'0'); return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }

function groupByDate(entries){
  const g={}; entries.forEach(e=>{ const d=(e.start_time||'').slice(0,10); if(!g[d])g[d]=[]; g[d].push(e); });
  return Object.entries(g).sort(([a],[b])=>b.localeCompare(a));
}

/* ─── Edit modal ─────────────────────────────────────────────── */
function EditModal({ entry, projects, api, onSave, onClose }) {
  const [f, setF] = useState({ project_id:String(entry.project_id), task_id:entry.task_id?String(entry.task_id):'', subtask_id:entry.subtask_id?String(entry.subtask_id):'', start_time:toLocal(entry.start_time), end_time:toLocal(entry.end_time), notes:entry.notes||'' });
  const [tasks, setTasks] = useState([]);
  const [subs,  setSubs]  = useState([]);
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  useEffect(()=>{ if(f.project_id) api.tasks.getByProject(+f.project_id).then(setTasks); },[f.project_id]);
  useEffect(()=>{ if(f.task_id) api.subtasks.getByTask(+f.task_id).then(setSubs); else setSubs([]); },[f.task_id]);
  const dur = Math.max(0,Math.floor((new Date(f.end_time)-new Date(f.start_time))/1000));
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div style={{display:'flex',justifyContent:'space-between',marginBottom:18}}>
          <h3 style={{margin:0,fontFamily:'Syne,sans-serif',fontSize:16,fontWeight:700}}>Edit Entry</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{fontSize:18}}>×</button>
        </div>
        <div style={{marginBottom:12}}>
          <label className="label-caps" style={{display:'block',marginBottom:5}}>Project</label>
          <select className="input" value={f.project_id} onChange={e=>{set('project_id',e.target.value);set('task_id','');set('subtask_id','');}}>
            {projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {tasks.length>0&&<div style={{marginBottom:12}}><label className="label-caps" style={{display:'block',marginBottom:5}}>Task</label><select className="input" value={f.task_id} onChange={e=>{set('task_id',e.target.value);set('subtask_id','');}}><option value="">None</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></div>}
        {subs.length>0&&<div style={{marginBottom:12}}><label className="label-caps" style={{display:'block',marginBottom:5}}>Subtask</label><select className="input" value={f.subtask_id} onChange={e=>set('subtask_id',e.target.value)}><option value="">None</option>{subs.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>}
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:12}}>
          <div><label className="label-caps" style={{display:'block',marginBottom:5}}>Start</label><input className="input" type="datetime-local" value={f.start_time} onChange={e=>set('start_time',e.target.value)}/></div>
          <div><label className="label-caps" style={{display:'block',marginBottom:5}}>End</label><input className="input" type="datetime-local" value={f.end_time} onChange={e=>set('end_time',e.target.value)}/></div>
        </div>
        {dur>0&&<div style={{padding:'7px 12px',background:'var(--surface2)',borderRadius:5,marginBottom:12,fontSize:12,color:'var(--muted)'}}>Duration: <span style={{color:'var(--text)',fontFamily:'IBM Plex Mono,monospace'}}>{fmt(dur)}</span></div>}
        <div style={{marginBottom:18}}><label className="label-caps" style={{display:'block',marginBottom:5}}>Notes</label><textarea className="input" value={f.notes} onChange={e=>set('notes',e.target.value)} rows={2}/></div>
        <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={()=>onSave({id:entry.id,project_id:+f.project_id,task_id:f.task_id?+f.task_id:null,subtask_id:f.subtask_id?+f.subtask_id:null,start_time:new Date(f.start_time).toISOString(),end_time:new Date(f.end_time).toISOString(),notes:f.notes})}>Save</button>
        </div>
      </div>
    </div>
  );
}

/* ─── Screenshots modal ──────────────────────────────────────── */
function ShotsModal({ entry, api, onClose }) {
  const [shots, setShots] = useState([]);
  useEffect(()=>{ api.screenshots.getByEntry(entry.id).then(setShots); },[entry.id]);
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{width:580}}>
        <div style={{display:'flex',justifyContent:'space-between',marginBottom:16}}>
          <h3 style={{margin:0,fontFamily:'Syne,sans-serif',fontSize:16,fontWeight:700}}>Screenshots — {entry.project_name}</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{fontSize:18}}>×</button>
        </div>
        {shots.length===0
          ? <div style={{textAlign:'center',padding:'30px 0',color:'var(--muted)',fontSize:12}}>No screenshots for this entry</div>
          : <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,maxHeight:'60vh',overflowY:'auto'}}>
              {shots.map(s=>(
                <div key={s.id} style={{borderRadius:6,overflow:'hidden',background:'var(--surface2)',border:'1px solid var(--border)',cursor:'pointer'}} onClick={()=>api.screenshots.open(s.file_path)}>
                  <img src={`file://${s.thumbnail_path||s.file_path}`} alt="" style={{width:'100%',height:88,objectFit:'cover',display:'block'}} onError={e=>{e.target.style.height='0';}}/>
                  <div style={{padding:'5px 8px',display:'flex',justifyContent:'space-between'}}>
                    <span style={{fontSize:10,color:'var(--muted)'}}>{new Date(s.captured_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span>
                    <span style={{fontSize:10,color:s.activity_score>50?'var(--green)':'var(--muted)'}}>{Math.round(s.activity_score)}%</span>
                  </div>
                </div>
              ))}
            </div>
        }
      </div>
    </div>
  );
}

/* ─── Main ───────────────────────────────────────────────────── */
export default function TimeEntries({ api, projects }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ project_id:'', start_date:'', end_date:'', entry_type:'' });
  const [search,  setSearch]  = useState('');
  const [modal,   setModal]   = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const f = {};
      if (filters.project_id) f.project_id = +filters.project_id;
      if (filters.start_date) f.start_date  = filters.start_date;
      if (filters.end_date)   f.end_date    = filters.end_date;
      const data = await api.entries.getAll(f);
      setEntries(data.filter(e=>e.end_time));
    } finally { setLoading(false); }
  }, [filters]);

  useEffect(()=>{ load(); },[load]);

  const filtered = entries.filter(e=>{
    if (filters.entry_type && e.entry_type!==filters.entry_type) return false;
    if (search) { const q=search.toLowerCase(); return (e.project_name||'').toLowerCase().includes(q)||(e.task_name||'').toLowerCase().includes(q)||(e.notes||'').toLowerCase().includes(q); }
    return true;
  });

  const grouped = groupByDate(filtered);
  const totalSec = filtered.reduce((a,e)=>a+(e.duration||0),0);
  const totalAmt = filtered.reduce((a,e)=>a+((e.duration||0)*(e.hourly_rate||0)/3600),0);
  const hasFilters = filters.project_id||filters.start_date||filters.end_date||filters.entry_type||search;

  const del = async (id) => { if(!confirm('Delete this entry?')) return; await api.entries.delete(id); await load(); };
  const saveEdit = async (data) => { await api.entries.update(data); setModal(null); await load(); };

  return (
    <div className="page-root">
      {/* Header */}
      <div className="page-header">
        <div>
          <div className="page-title">Time Entries</div>
          <div className="page-sub">{filtered.length} entries · {fmt(totalSec)}{totalAmt>0?` · ${fmtCur(totalAmt)}`:''}</div>
        </div>
      </div>

      {/* Filter bar */}
      <div style={{padding:'10px 24px 0',flexShrink:0}}>
        <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}}>
          <div style={{position:'relative',flex:'1 1 160px',minWidth:140}}>
            <Search size={13} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--muted)',pointerEvents:'none'}}/>
            <input className="input" style={{paddingLeft:30}} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search…"/>
          </div>
          <select className="input" style={{flex:'0 1 150px'}} value={filters.project_id} onChange={e=>setFilters(f=>({...f,project_id:e.target.value}))}>
            <option value="">All Projects</option>
            {projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="input" style={{flex:'0 1 130px'}} value={filters.entry_type} onChange={e=>setFilters(f=>({...f,entry_type:e.target.value}))}>
            <option value="">All Types</option>
            <option value="auto">⏱ Auto</option>
            <option value="manual">✎ Manual</option>
          </select>
          <input className="input" type="date" style={{flex:'0 1 140px'}} value={filters.start_date} onChange={e=>setFilters(f=>({...f,start_date:e.target.value}))}/>
          <span style={{color:'var(--muted)',alignSelf:'center',flexShrink:0}}>→</span>
          <input className="input" type="date" style={{flex:'0 1 140px'}} value={filters.end_date} onChange={e=>setFilters(f=>({...f,end_date:e.target.value}))}/>
          {hasFilters&&<button className="btn btn-ghost btn-sm" onClick={()=>{setFilters({project_id:'',start_date:'',end_date:'',entry_type:''});setSearch('');}}><X size={13}/> Clear</button>}
        </div>
      </div>

      {/* Scrollable body */}
      <div className="page-body">
        {loading ? (
          <div style={{textAlign:'center',padding:40,color:'var(--muted)'}}>Loading…</div>
        ) : filtered.length===0 ? (
          <div style={{textAlign:'center',padding:'60px 0',color:'var(--muted)'}}>
            <Clock size={36} color="var(--border)" style={{marginBottom:12}}/>
            <div style={{fontSize:14,color:'var(--text-dim)'}}>No entries found</div>
            {hasFilters&&<div style={{fontSize:12,marginTop:6}}>Try clearing the filters</div>}
          </div>
        ) : grouped.map(([date,dayEntries])=>{
          const daySec = dayEntries.reduce((a,e)=>a+(e.duration||0),0);
          const dayAmt = dayEntries.reduce((a,e)=>a+((e.duration||0)*(e.hourly_rate||0)/3600),0);
          return (
            <div key={date} style={{marginBottom:16}}>
              {/* Date header */}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6,padding:'0 2px'}}>
                <span className="label-caps">{fmtDate(date+'T12:00:00')}</span>
                <div style={{display:'flex',gap:12,alignItems:'center'}}>
                  {dayAmt>0&&<span style={{fontSize:11,color:'var(--muted)',fontFamily:'IBM Plex Mono,monospace'}}>{fmtCur(dayAmt)}</span>}
                  <span style={{fontSize:12,color:'var(--text-dim)',fontFamily:'IBM Plex Mono,monospace'}}>{fmt(daySec)}</span>
                </div>
              </div>

              <div className="card" style={{overflow:'hidden'}}>
                {dayEntries.map((e,i)=>{
                  const amt = (e.duration||0)*(e.hourly_rate||0)/3600;
                  return (
                    <div key={e.id} style={{ display:'flex', alignItems:'center', padding:'10px 14px', borderBottom:i<dayEntries.length-1?'1px solid var(--border)':'none', gap:12, transition:'background 0.1s' }}
                      onMouseEnter={el=>el.currentTarget.style.background='var(--surface2)'}
                      onMouseLeave={el=>el.currentTarget.style.background='transparent'}>
                      <div style={{width:3,height:34,borderRadius:2,background:e.project_color||'var(--accent)',flexShrink:0}}/>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:2,flexWrap:'wrap'}}>
                          <span style={{fontSize:13,fontWeight:500,color:'var(--text)',whiteSpace:'nowrap'}}>{e.project_name}</span>
                          {e.task_name&&<><span style={{color:'var(--muted2)'}}>›</span><span style={{fontSize:12,color:'var(--text-dim)',whiteSpace:'nowrap'}}>{e.task_name}</span></>}
                          {e.subtask_name&&<><span style={{color:'var(--muted2)'}}>›</span><span style={{fontSize:12,color:'var(--muted)',whiteSpace:'nowrap'}}>{e.subtask_name}</span></>}
                          <span className="badge" style={{background:e.entry_type==='manual'?'rgba(139,92,246,0.12)':'var(--accent-dim)',color:e.entry_type==='manual'?'var(--purple)':'var(--accent)',fontSize:9}}>
                            {e.entry_type==='manual'?'✎ MANUAL':'⏱ AUTO'}
                          </span>
                        </div>
                        <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap'}}>
                          <span style={{fontSize:11,color:'var(--muted)'}}>{fmtTime(e.start_time)} – {fmtTime(e.end_time)}</span>
                          {e.notes&&<span style={{fontSize:11,color:'var(--muted)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:200}}>· {e.notes}</span>}
                        </div>
                      </div>
                      {e.activity_score>0&&<div style={{textAlign:'center',flexShrink:0}} className="hide-sm"><div style={{fontSize:11,color:e.activity_score>50?'var(--green)':'var(--muted)',fontFamily:'IBM Plex Mono,monospace'}}>{Math.round(e.activity_score)}%</div><div style={{fontSize:9,color:'var(--muted2)'}}>activity</div></div>}
                      {e.hourly_rate>0&&<div style={{textAlign:'right',flexShrink:0,minWidth:72}} className="hide-sm"><div style={{fontSize:12,color:'var(--text-dim)',fontFamily:'IBM Plex Mono,monospace'}}>{fmtCur(amt,e.currency)}</div><div style={{fontSize:9,color:'var(--muted2)'}}>{e.hourly_rate}/hr</div></div>}
                      <div style={{fontFamily:'IBM Plex Mono,monospace',fontSize:13,color:'var(--text)',fontWeight:500,flexShrink:0,minWidth:52,textAlign:'right'}}>{fmt(e.duration||0)}</div>
                      <div style={{display:'flex',gap:2,flexShrink:0}}>
                        <button className="btn btn-ghost btn-icon btn-sm" data-tip="Screenshots" onClick={()=>setModal({type:'shots',entry:e})}><Camera size={13}/></button>
                        <button className="btn btn-ghost btn-icon btn-sm" data-tip="Edit" onClick={()=>setModal({type:'edit',entry:e})}><Edit2 size={13}/></button>
                        <button className="btn btn-ghost btn-icon btn-sm" data-tip="Delete" style={{color:'var(--red)'}} onClick={()=>del(e.id)}><Trash2 size={13}/></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {modal?.type==='edit'&&<EditModal entry={modal.entry} projects={projects} api={api} onSave={saveEdit} onClose={()=>setModal(null)}/>}
      {modal?.type==='shots'&&<ShotsModal entry={modal.entry} api={api} onClose={()=>setModal(null)}/>}
    </div>
  );
}
