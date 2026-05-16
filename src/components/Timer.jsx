import React, { useState, useEffect, useCallback } from 'react';
import { Play, Square, Camera, Activity, ChevronRight, Edit, Clock } from 'lucide-react';

function fmtElapsed(s) {
  return `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor((s%3600)/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
}
function fmt(s) { const h=Math.floor(s/3600),m=Math.floor((s%3600)/60); return h>0?`${h}h ${m}m`:`${m}m`; }
function fmtCur(a,c='USD') { try{return new Intl.NumberFormat('en-US',{style:'currency',currency:c,minimumFractionDigits:2}).format(a);}catch{return`$${a.toFixed(2)}`;} }
function toLocal(d){ const pad=n=>String(n).padStart(2,'0'); return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }

/* ─── Manual entry modal ─────────────────────────────────────── */
function ManualModal({ projects, api, onSave, onClose }) {
  const [form, setForm] = useState({
    project_id:'', task_id:'', subtask_id:'',
    start_time: toLocal(new Date(Date.now()-3600000)),
    end_time:   toLocal(new Date()),
    notes:'',
  });
  const [tasks, setTasks]     = useState([]);
  const [subs,  setSubs]      = useState([]);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  useEffect(()=>{ if(form.project_id) api.tasks.getByProject(+form.project_id).then(setTasks); else setTasks([]); set('task_id',''); }, [form.project_id]);
  useEffect(()=>{ if(form.task_id) api.subtasks.getByTask(+form.task_id).then(setSubs); else setSubs([]); set('subtask_id',''); }, [form.task_id]);

  const dur = Math.max(0, Math.floor((new Date(form.end_time)-new Date(form.start_time))/1000));

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
          <h3 style={{ margin:0, fontFamily:'Syne,sans-serif', fontSize:16, fontWeight:700 }}>
            <span style={{color:'var(--purple)'}}>✎</span> Manual Entry
          </h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{fontSize:18}}>×</button>
        </div>
        <div style={{marginBottom:12}}>
          <label className="label-caps" style={{display:'block',marginBottom:5}}>Project *</label>
          <select className="input" value={form.project_id} onChange={e=>set('project_id',e.target.value)}>
            <option value="">Select project…</option>
            {projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {tasks.length>0&&(
          <div style={{marginBottom:12}}>
            <label className="label-caps" style={{display:'block',marginBottom:5}}>Task</label>
            <select className="input" value={form.task_id} onChange={e=>set('task_id',e.target.value)}>
              <option value="">No specific task</option>
              {tasks.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}
        {subs.length>0&&(
          <div style={{marginBottom:12}}>
            <label className="label-caps" style={{display:'block',marginBottom:5}}>Subtask</label>
            <select className="input" value={form.subtask_id} onChange={e=>set('subtask_id',e.target.value)}>
              <option value="">No specific subtask</option>
              {subs.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:12}}>
          <div>
            <label className="label-caps" style={{display:'block',marginBottom:5}}>Start *</label>
            <input className="input" type="datetime-local" value={form.start_time} onChange={e=>set('start_time',e.target.value)} />
          </div>
          <div>
            <label className="label-caps" style={{display:'block',marginBottom:5}}>End *</label>
            <input className="input" type="datetime-local" value={form.end_time} onChange={e=>set('end_time',e.target.value)} />
          </div>
        </div>
        {dur>0&&(
          <div style={{padding:'8px 12px',background:'rgba(139,92,246,0.08)',border:'1px solid rgba(139,92,246,0.18)',borderRadius:6,marginBottom:12,fontSize:12}}>
            Duration:&nbsp;<span style={{color:'var(--purple)',fontFamily:'IBM Plex Mono,monospace',fontWeight:600}}>{fmtElapsed(dur)}</span>
          </div>
        )}
        <div style={{marginBottom:20}}>
          <label className="label-caps" style={{display:'block',marginBottom:5}}>Notes</label>
          <textarea className="input" value={form.notes} onChange={e=>set('notes',e.target.value)} placeholder="What did you work on?" rows={2} />
        </div>
        <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" style={{background:'var(--purple)',borderColor:'var(--purple)'}}
            disabled={!form.project_id||dur<=0}
            onClick={()=>onSave({
              ...form,
              project_id:+form.project_id,
              task_id:    form.task_id    ? +form.task_id    : null,
              subtask_id: form.subtask_id ? +form.subtask_id : null,
              start_time: new Date(form.start_time).toISOString(),
              end_time:   new Date(form.end_time).toISOString(),
            })}>
            Save Entry
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main ───────────────────────────────────────────────────── */
export default function Timer({ api, projects, activeEntry, onEntryChange, settings }) {
  const [elapsed,    setElapsed]    = useState(0);
  const [sel,        setSel]        = useState({ project_id:'', task_id:'', subtask_id:'', notes:'' });
  const [tasks,      setTasks]      = useState([]);
  const [subs,       setSubs]       = useState([]);
  const [activity,   setActivity]   = useState({ score:0, keyEvents:0, mouseEvents:0 });
  const [screenshots,setScreenshots]= useState([]);
  const [showManual, setShowManual] = useState(false);
  const [recent,     setRecent]     = useState([]);

  const set = (k,v) => setSel(s=>({...s,[k]:v}));

  useEffect(()=>{ if(!activeEntry){setElapsed(0);return;} const s=new Date(activeEntry.start_time).getTime(); const t=()=>setElapsed(Math.floor((Date.now()-s)/1000)); t(); const iv=setInterval(t,1000); return()=>clearInterval(iv); },[activeEntry?.id]);
  useEffect(()=>{ if(sel.project_id) api.tasks.getByProject(+sel.project_id).then(setTasks); else setTasks([]); set('task_id',''); },[sel.project_id]);
  useEffect(()=>{ if(sel.task_id) api.subtasks.getByTask(+sel.task_id).then(setSubs); else setSubs([]); set('subtask_id',''); },[sel.task_id]);

  useEffect(()=>{
    const iv=setInterval(()=>api.activity.getCurrent().then(setActivity).catch(()=>{}),3000);
    return()=>clearInterval(iv);
  },[]);

  useEffect(()=>{ if(activeEntry) api.screenshots.getByEntry(activeEntry.id).then(setScreenshots).catch(()=>[]); else setScreenshots([]); },[activeEntry?.id]);
  useEffect(()=>{ loadRecent(); },[activeEntry]);

  const loadRecent = async()=>{ try{ const e=await api.entries.getAll({limit:6}); setRecent(e.filter(x=>x.end_time).slice(0,5)); }catch{} };

  const handleStart = async()=>{
    if(!sel.project_id) return;
    const e=await api.entries.start({ project_id:+sel.project_id, task_id:sel.task_id?+sel.task_id:null, subtask_id:sel.subtask_id?+sel.subtask_id:null, notes:sel.notes });
    await onEntryChange(e);
  };
  const handleStop = async()=>{
    if(!activeEntry) return;
    await api.entries.stop(activeEntry.id);
    await onEntryChange(null); loadRecent();
  };
  const handleCapture = async()=>{ await api.screenshots.captureNow(); if(activeEntry) api.screenshots.getByEntry(activeEntry.id).then(setScreenshots); };
  const handleManual = async(data)=>{ await api.entries.createManual(data); setShowManual(false); loadRecent(); };

  const isActive   = !!activeEntry;
  const selProject = projects.find(p=>p.id===+sel.project_id);
  const intervalMin= Math.round(+((settings?.screenshot_interval)||600)/60);
  const earning    = isActive && activeEntry.hourly_rate > 0 ? fmtCur((elapsed*activeEntry.hourly_rate)/3600) : null;

  return (
    <div className="page-root">
      <div className="page-header">
        <div>
          <div className="page-title">Time Tracker</div>
          <div className="page-sub">Screenshots every ~{intervalMin} min · Activity: mouse + keyboard</div>
        </div>
        <button className="btn btn-secondary" onClick={()=>setShowManual(true)}>
          <Edit size={14} /> Manual Entry
        </button>
      </div>

      <div className="page-body">
        <div style={{ display:'grid', gridTemplateColumns:'1fr 320px', gap:18 }}>

          {/* Left column */}
          <div>
            {/* Timer display */}
            <div className={`card ${isActive?'glow-green':''}`}
              style={{ padding:'28px 24px', marginBottom:14, textAlign:'center', background:isActive?'rgba(34,197,94,0.04)':'var(--surface)', borderColor:isActive?'rgba(34,197,94,0.2)':'var(--border)', transition:'all 0.3s' }}>
              <div className="timer-display" style={{ fontSize:68, fontWeight:600, color:isActive?'var(--green)':'var(--muted)', lineHeight:1, letterSpacing:'-0.04em' }}>
                {fmtElapsed(elapsed)}
              </div>
              {isActive ? (
                <div style={{ marginTop:12 }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8, marginBottom:5 }}>
                    <span style={{ width:8, height:8, borderRadius:'50%', background:activeEntry.project_color, display:'inline-block' }} />
                    <span style={{ fontSize:14, fontWeight:500 }}>{activeEntry.project_name}</span>
                    {activeEntry.task_name&&<><ChevronRight size={14} color="var(--muted)"/><span style={{fontSize:13,color:'var(--text-dim)'}}>{activeEntry.task_name}</span></>}
                    {activeEntry.subtask_name&&<><ChevronRight size={14} color="var(--muted)"/><span style={{fontSize:12,color:'var(--muted)'}}>{activeEntry.subtask_name}</span></>}
                  </div>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                    <span className="badge" style={{background:'rgba(34,197,94,0.1)',color:'var(--green)',fontSize:9}}>● AUTO</span>
                    <span style={{fontSize:11,color:'var(--muted)'}}>since {new Date(activeEntry.start_time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span>
                    {earning&&<span style={{fontSize:11,color:'var(--green)',fontFamily:'IBM Plex Mono,monospace'}}>{earning}</span>}
                  </div>
                </div>
              ) : (
                <div style={{marginTop:10,fontSize:13,color:'var(--muted)'}}>Select a project and hit Start</div>
              )}
            </div>

            {/* Project selector (only when not active) */}
            {!isActive && (
              <div className="card" style={{ padding:18, marginBottom:14 }}>
                <div style={{marginBottom:12}}>
                  <label className="label-caps" style={{display:'block',marginBottom:5}}>Project</label>
                  <select className="input" value={sel.project_id} onChange={e=>set('project_id',e.target.value)}>
                    <option value="">Select project…</option>
                    {projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                {tasks.length>0&&(
                  <div style={{marginBottom:12}}>
                    <label className="label-caps" style={{display:'block',marginBottom:5}}>Task</label>
                    <select className="input" value={sel.task_id} onChange={e=>set('task_id',e.target.value)}>
                      <option value="">No specific task</option>
                      {tasks.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                )}
                {subs.length>0&&(
                  <div style={{marginBottom:12}}>
                    <label className="label-caps" style={{display:'block',marginBottom:5}}>Subtask</label>
                    <select className="input" value={sel.subtask_id} onChange={e=>set('subtask_id',e.target.value)}>
                      <option value="">No specific subtask</option>
                      {subs.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label className="label-caps" style={{display:'block',marginBottom:5}}>Notes</label>
                  <input className="input" value={sel.notes} onChange={e=>set('notes',e.target.value)} placeholder="What are you working on?" />
                </div>
              </div>
            )}

            {/* Start / Stop button */}
            <div style={{display:'flex',gap:10,marginBottom:14}}>
              {!isActive ? (
                <button className="btn btn-success" onClick={handleStart} disabled={!sel.project_id}
                  style={{ flex:1, justifyContent:'center', padding:'14px 0', fontSize:15, fontWeight:600, borderRadius:8, opacity:sel.project_id?1:0.42 }}>
                  <Play size={18} fill="var(--green)" /> Start Tracking
                </button>
              ) : (
                <>
                  <button className="btn btn-danger" onClick={handleStop}
                    style={{ flex:1, justifyContent:'center', padding:'14px 0', fontSize:15, fontWeight:600, borderRadius:8 }}>
                    <Square size={18} fill="var(--red)" /> Stop Tracking
                  </button>
                  <button className="btn btn-secondary" onClick={handleCapture} style={{padding:'14px 16px'}} data-tip="Capture screenshot now">
                    <Camera size={16} />
                  </button>
                </>
              )}
            </div>

            {/* Recent entries */}
            {recent.length>0&&(
              <div className="card" style={{overflow:'hidden'}}>
                <div style={{padding:'11px 16px',borderBottom:'1px solid var(--border)',fontSize:11,fontWeight:600,color:'var(--muted)',textTransform:'uppercase',letterSpacing:'0.06em'}}>
                  Recent — click to reuse
                </div>
                {recent.map(e=>(
                  <div key={e.id} className="card-hover"
                    style={{padding:'9px 16px',borderBottom:'1px solid var(--border)',cursor:'pointer',display:'flex',justifyContent:'space-between',alignItems:'center'}}
                    onClick={()=>{ set('project_id',String(e.project_id)); if(e.task_id) set('task_id',String(e.task_id)); if(e.subtask_id) set('subtask_id',String(e.subtask_id)); if(e.notes) set('notes',e.notes); }}>
                    <div style={{minWidth:0}}>
                      <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:1}}>
                        <span style={{width:6,height:6,borderRadius:'50%',background:e.project_color||'var(--accent)',display:'inline-block',flexShrink:0}}/>
                        <span style={{fontSize:12,fontWeight:500,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e.project_name}</span>
                        {e.task_name&&<span style={{fontSize:11,color:'var(--muted)',flexShrink:0}}>› {e.task_name}</span>}
                      </div>
                      {e.notes&&<div style={{fontSize:11,color:'var(--muted)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e.notes}</div>}
                    </div>
                    <div style={{display:'flex',alignItems:'center',gap:8,flexShrink:0}}>
                      <span className="timer-display" style={{fontSize:11,color:'var(--muted)'}}>{fmt(e.duration)}</span>
                      <Play size={11} color="var(--muted)" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right column */}
          <div style={{display:'flex',flexDirection:'column',gap:14}}>
            {/* Activity monitor */}
            <div className="card" style={{padding:16}}>
              <div className="label-caps" style={{marginBottom:12}}>
                <Activity size={12} style={{display:'inline',marginRight:5,verticalAlign:'middle'}} />Activity Monitor
              </div>
              {!isActive ? (
                <div style={{textAlign:'center',padding:'12px 0',color:'var(--muted)',fontSize:12}}>
                  Start tracking to monitor activity
                </div>
              ) : (
                <>
                  <div style={{textAlign:'center',padding:'8px 0 12px'}}>
                    <div className="timer-display" style={{ fontSize:44, fontWeight:600, lineHeight:1, color: activity.score>60?'var(--green)':activity.score>30?'var(--accent)':'var(--muted)' }}>
                      {activity.score}%
                    </div>
                    <div style={{fontSize:11,color:'var(--muted)',marginTop:5}}>Activity Level</div>
                  </div>
                  <div style={{height:6,background:'var(--border)',borderRadius:3,overflow:'hidden',marginBottom:12}}>
                    <div style={{ height:'100%', borderRadius:3, transition:'width 0.5s, background 0.5s', width:`${activity.score}%`, background:activity.score>60?'var(--green)':activity.score>30?'var(--accent)':'var(--muted)' }} />
                  </div>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
                    {[['Mouse',activity.mouseEvents||0],['Keys',activity.keyEvents||0]].map(([l,v])=>(
                      <div key={l} style={{padding:8,background:'var(--bg)',borderRadius:5,textAlign:'center'}}>
                        <div className="timer-display" style={{fontSize:18,color:'var(--text)',fontWeight:500}}>{v}</div>
                        <div style={{fontSize:10,color:'var(--muted)'}}>{l} Events</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Screenshots */}
            <div className="card" style={{overflow:'hidden',flex:1}}>
              <div style={{padding:'11px 16px',borderBottom:'1px solid var(--border)',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <span className="label-caps"><Camera size={12} style={{display:'inline',marginRight:5,verticalAlign:'middle'}}/>Screenshots</span>
                {isActive&&<button className="btn btn-ghost btn-icon btn-sm" onClick={handleCapture}><Camera size={13}/></button>}
              </div>
              <div style={{padding:10,overflow:'auto',maxHeight:280}}>
                {screenshots.length===0 ? (
                  <div style={{textAlign:'center',padding:'20px 0',color:'var(--muted)',fontSize:12}}>
                    {isActive?'Auto-captures appear here':'Start tracking to see screenshots'}
                  </div>
                ) : (
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
                    {screenshots.slice(0,8).map(s=>(
                      <div key={s.id} style={{borderRadius:5,overflow:'hidden',background:'var(--surface2)',cursor:'pointer',border:'1px solid var(--border)'}}
                        onClick={()=>api.screenshots.open(s.file_path)}>
                        <img src={`file://${s.thumbnail_path||s.file_path}`} alt="" style={{width:'100%',height:66,objectFit:'cover',display:'block'}} onError={e=>{e.target.style.height='0';}} />
                        <div style={{padding:'4px 7px',display:'flex',justifyContent:'space-between'}}>
                          <span style={{fontSize:10,color:'var(--muted)'}}>{new Date(s.captured_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span>
                          <span style={{fontSize:10,color:s.activity_score>50?'var(--green)':'var(--muted)'}}>{Math.round(s.activity_score)}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {showManual&&<ManualModal projects={projects} api={api} onSave={handleManual} onClose={()=>setShowManual(false)} />}
    </div>
  );
}
