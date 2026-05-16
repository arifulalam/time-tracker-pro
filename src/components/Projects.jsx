import React, { useState, useEffect, useCallback } from 'react';
import { Plus, ChevronRight, ChevronDown, Edit2, Trash2, DollarSign, FolderOpen, Tag, Hash } from 'lucide-react';

const COLORS = ['#f97316','#3b82f6','#22c55e','#8b5cf6','#ec4899','#06b6d4','#f59e0b','#ef4444','#14b8a6','#a855f7'];

/* ─── Shared modal wrapper ───────────────────────────────────── */
function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal">
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:20}}>
          <h3 style={{margin:0,fontFamily:'Syne,sans-serif',fontSize:16,fontWeight:700}}>{title}</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{fontSize:18}}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ─── Project form ───────────────────────────────────────────── */
function ProjectForm({ initial, onSave, onClose }) {
  const [f, setF] = useState({ name:'', description:'', hourly_rate:'', currency:'USD', color:'#f97316', ...initial });
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  return (
    <div>
      <div style={{marginBottom:14}}>
        <label className="label-caps" style={{display:'block',marginBottom:5}}>Project Name *</label>
        <input className="input" value={f.name} onChange={e=>set('name',e.target.value)} placeholder="e.g. Website Redesign" autoFocus />
      </div>
      <div style={{marginBottom:14}}>
        <label className="label-caps" style={{display:'block',marginBottom:5}}>Description</label>
        <textarea className="input" value={f.description} onChange={e=>set('description',e.target.value)} placeholder="Optional…" rows={2} />
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:14}}>
        <div>
          <label className="label-caps" style={{display:'block',marginBottom:5}}>Hourly Rate</label>
          <input className="input" type="number" min="0" step="0.01" value={f.hourly_rate} onChange={e=>set('hourly_rate',e.target.value)} placeholder="0.00" />
        </div>
        <div>
          <label className="label-caps" style={{display:'block',marginBottom:5}}>Currency</label>
          <select className="input" value={f.currency} onChange={e=>set('currency',e.target.value)}>
            {['USD','EUR','GBP','BDT','INR','CAD','AUD','JPY','CNY','SGD','CHF'].map(c=><option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div style={{marginBottom:22}}>
        <label className="label-caps" style={{display:'block',marginBottom:8}}>Color</label>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
          {COLORS.map(c=>(
            <div key={c} onClick={()=>set('color',c)} style={{ width:26, height:26, borderRadius:'50%', background:c, cursor:'pointer', border:`2px solid ${f.color===c?'#fff':'transparent'}`, boxShadow:f.color===c?`0 0 0 2px ${c}`:'none', transition:'all 0.15s' }} />
          ))}
        </div>
      </div>
      <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!f.name.trim()} onClick={()=>onSave(f)}>
          {initial?.id?'Update Project':'Create Project'}
        </button>
      </div>
    </div>
  );
}

/* ─── Task form ──────────────────────────────────────────────── */
function TaskForm({ projectId, initial, onSave, onClose, defaultRate }) {
  const [f, setF] = useState({ name:'', description:'', hourly_rate:'', ...initial });
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  return (
    <div>
      <div style={{marginBottom:14}}>
        <label className="label-caps" style={{display:'block',marginBottom:5}}>Task Name *</label>
        <input className="input" value={f.name} onChange={e=>set('name',e.target.value)} placeholder="e.g. Frontend Development" autoFocus />
      </div>
      <div style={{marginBottom:14}}>
        <label className="label-caps" style={{display:'block',marginBottom:5}}>Description</label>
        <input className="input" value={f.description} onChange={e=>set('description',e.target.value)} placeholder="Optional…" />
      </div>
      <div style={{marginBottom:22}}>
        <label className="label-caps" style={{display:'block',marginBottom:5}}>Hourly Rate</label>
        <input className="input" type="number" min="0" step="0.01" value={f.hourly_rate} onChange={e=>set('hourly_rate',e.target.value)} placeholder={`Inherit from project (${defaultRate||0})`} />
      </div>
      <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!f.name.trim()} onClick={()=>onSave({...f,project_id:projectId})}>
          {initial?.id?'Update Task':'Add Task'}
        </button>
      </div>
    </div>
  );
}

/* ─── Subtask form ───────────────────────────────────────────── */
function SubtaskForm({ taskId, initial, onSave, onClose, defaultRate }) {
  const [f, setF] = useState({ name:'', description:'', hourly_rate:'', ...initial });
  const set = (k,v) => setF(x=>({...x,[k]:v}));
  return (
    <div>
      <div style={{marginBottom:14}}>
        <label className="label-caps" style={{display:'block',marginBottom:5}}>Subtask Name *</label>
        <input className="input" value={f.name} onChange={e=>set('name',e.target.value)} placeholder="e.g. UI Components" autoFocus />
      </div>
      <div style={{marginBottom:14}}>
        <label className="label-caps" style={{display:'block',marginBottom:5}}>Description</label>
        <input className="input" value={f.description} onChange={e=>set('description',e.target.value)} placeholder="Optional…" />
      </div>
      <div style={{marginBottom:22}}>
        <label className="label-caps" style={{display:'block',marginBottom:5}}>Hourly Rate</label>
        <input className="input" type="number" min="0" step="0.01" value={f.hourly_rate} onChange={e=>set('hourly_rate',e.target.value)} placeholder={`Inherit (${defaultRate||0})`} />
      </div>
      <div style={{display:'flex',gap:8,justifyContent:'flex-end'}}>
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!f.name.trim()} onClick={()=>onSave({...f,task_id:taskId})}>
          {initial?.id?'Update Subtask':'Add Subtask'}
        </button>
      </div>
    </div>
  );
}

/* ─── Main ───────────────────────────────────────────────────── */
export default function Projects({ api, projects, onProjectsChange }) {
  const [expandedP, setExpandedP] = useState({});
  const [expandedT, setExpandedT] = useState({});
  const [tasksByP,  setTasksByP]  = useState({});
  const [subsByT,   setSubsByT]   = useState({});
  const [modal,     setModal]     = useState(null);

  const loadTasks = async (pid) => { const t=await api.tasks.getByProject(pid); setTasksByP(p=>({...p,[pid]:t})); };
  const loadSubs  = async (tid) => { const s=await api.subtasks.getByTask(tid); setSubsByT(p=>({...p,[tid]:s})); };

  const toggleProject = async (pid) => {
    setExpandedP(p=>({...p,[pid]:!p[pid]}));
    if (!tasksByP[pid]) await loadTasks(pid);
  };
  const toggleTask = async (tid) => {
    setExpandedT(p=>({...p,[tid]:!p[tid]}));
    if (!subsByT[tid]) await loadSubs(tid);
  };

  const saveProject = async (data) => {
    const d = { ...data, hourly_rate: parseFloat(data.hourly_rate)||0 };
    if (data.id) await api.projects.update(d); else await api.projects.create(d);
    await onProjectsChange(); setModal(null);
  };
  const saveTask = async (data) => {
    const d = { ...data, hourly_rate: data.hourly_rate===''?null:parseFloat(data.hourly_rate) };
    if (data.id) await api.tasks.update(d); else await api.tasks.create(d);
    await loadTasks(data.project_id); await onProjectsChange(); setModal(null);
  };
  const saveSub = async (data) => {
    const d = { ...data, hourly_rate: data.hourly_rate===''?null:parseFloat(data.hourly_rate) };
    if (data.id) await api.subtasks.update(d); else await api.subtasks.create(d);
    await loadSubs(data.task_id); setModal(null);
  };
  const delProject = async (id) => { if(!confirm('Archive this project?')) return; await api.projects.delete(id); await onProjectsChange(); };
  const delTask     = async (id,pid) => { if(!confirm('Delete task?')) return; await api.tasks.delete(id); await loadTasks(pid); };
  const delSub      = async (id,tid) => { if(!confirm('Delete subtask?')) return; await api.subtasks.delete(id); await loadSubs(tid); };

  return (
    <div className="page-root">
      <div className="page-header">
        <div>
          <div className="page-title">Projects</div>
          <div className="page-sub">{projects.length} project{projects.length!==1?'s':''}</div>
        </div>
        <button className="btn btn-primary" onClick={()=>setModal({type:'project'})}>
          <Plus size={14}/> New Project
        </button>
      </div>

      <div className="page-body">
        {projects.length===0 ? (
          <div style={{textAlign:'center',padding:'60px 0',color:'var(--muted)'}}>
            <FolderOpen size={40} color="var(--border)" style={{marginBottom:12}} />
            <div style={{fontSize:15,marginBottom:6,color:'var(--text-dim)'}}>No projects yet</div>
            <div style={{fontSize:13,marginBottom:18}}>Create your first project to start tracking</div>
            <button className="btn btn-primary" onClick={()=>setModal({type:'project'})}><Plus size={14}/> Create Project</button>
          </div>
        ) : (
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            {projects.map(proj=>(
              <div key={proj.id} className="card" style={{overflow:'hidden'}}>
                {/* Project row */}
                <div style={{padding:'13px 16px',display:'flex',alignItems:'center',gap:10,cursor:'pointer'}} onClick={()=>toggleProject(proj.id)}>
                  <span style={{color:'var(--muted)',display:'flex',flexShrink:0}}>
                    {expandedP[proj.id]?<ChevronDown size={14}/>:<ChevronRight size={14}/>}
                  </span>
                  <div style={{width:10,height:10,borderRadius:'50%',background:proj.color,flexShrink:0}} />
                  <span style={{fontWeight:600,fontSize:14,flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{proj.name}</span>
                  {proj.description&&<span style={{fontSize:12,color:'var(--muted)',flex:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} className="hide-sm">{proj.description}</span>}
                  <div style={{display:'flex',gap:14,alignItems:'center',flexShrink:0}}>
                    <span style={{fontSize:11,color:'var(--muted)'}} className="hide-sm">{proj.task_count||0} tasks</span>
                    <div style={{display:'flex',alignItems:'center',gap:4}} className="hide-sm">
                      <DollarSign size={11} color="var(--muted)"/>
                      <span className="timer-display" style={{fontSize:11,color:'var(--text-dim)'}}>{parseFloat(proj.hourly_rate||0).toFixed(2)}/hr {proj.currency}</span>
                    </div>
                    <div style={{display:'flex',gap:3}} onClick={e=>e.stopPropagation()}>
                      <button className="btn btn-ghost btn-icon btn-sm" data-tip="Edit" onClick={()=>setModal({type:'project',data:proj})}><Edit2 size={13}/></button>
                      <button className="btn btn-ghost btn-icon btn-sm" data-tip="Add task" onClick={()=>setModal({type:'task',projectId:proj.id,defaultRate:proj.hourly_rate})}><Plus size={13}/></button>
                      <button className="btn btn-ghost btn-icon btn-sm" style={{color:'var(--red)'}} data-tip="Archive" onClick={()=>delProject(proj.id)}><Trash2 size={13}/></button>
                    </div>
                  </div>
                </div>

                {/* Tasks */}
                {expandedP[proj.id]&&(
                  <div style={{borderTop:'1px solid var(--border)'}}>
                    {(tasksByP[proj.id]||[]).length===0&&(
                      <div style={{padding:'10px 36px',fontSize:12,color:'var(--muted2)',background:'var(--surface2)'}}>
                        No tasks —&nbsp;<span style={{color:'var(--accent)',cursor:'pointer'}} onClick={()=>setModal({type:'task',projectId:proj.id,defaultRate:proj.hourly_rate})}>add one</span>
                      </div>
                    )}
                    {(tasksByP[proj.id]||[]).map(task=>(
                      <div key={task.id}>
                        <div style={{padding:'9px 16px 9px 36px',display:'flex',alignItems:'center',gap:10,background:'var(--surface2)',borderBottom:'1px solid var(--border)',cursor:'pointer'}} onClick={()=>toggleTask(task.id)}>
                          <span style={{color:'var(--muted)',display:'flex',flexShrink:0}}>{expandedT[task.id]?<ChevronDown size={12}/>:<ChevronRight size={12}/>}</span>
                          <Tag size={12} color="var(--muted)" style={{flexShrink:0}}/>
                          <span style={{flex:1,fontSize:13,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{task.name}</span>
                          <span style={{fontSize:11,color:'var(--muted)'}} className="hide-sm">{task.subtask_count||0} subtasks</span>
                          <span className="timer-display" style={{fontSize:11,color:'var(--muted)'}} className="hide-sm">
                            {task.hourly_rate!=null?`${parseFloat(task.hourly_rate).toFixed(2)}/hr`:`inherit (${proj.hourly_rate})`}
                          </span>
                          <div style={{display:'flex',gap:3}} onClick={e=>e.stopPropagation()}>
                            <button className="btn btn-ghost btn-icon btn-sm" onClick={()=>setModal({type:'task',projectId:proj.id,data:task,defaultRate:proj.hourly_rate})}><Edit2 size={12}/></button>
                            <button className="btn btn-ghost btn-icon btn-sm" onClick={()=>setModal({type:'subtask',taskId:task.id,defaultRate:task.hourly_rate??proj.hourly_rate})}><Plus size={12}/></button>
                            <button className="btn btn-ghost btn-icon btn-sm" style={{color:'var(--red)'}} onClick={()=>delTask(task.id,proj.id)}><Trash2 size={12}/></button>
                          </div>
                        </div>
                        {/* Subtasks */}
                        {expandedT[task.id]&&(
                          <div>
                            {(subsByT[task.id]||[]).length===0&&(
                              <div style={{padding:'7px 52px',fontSize:11,color:'var(--muted2)',background:'var(--bg)',borderBottom:'1px solid var(--border)'}}>No subtasks</div>
                            )}
                            {(subsByT[task.id]||[]).map(sub=>(
                              <div key={sub.id} style={{padding:'7px 16px 7px 56px',display:'flex',alignItems:'center',gap:10,background:'var(--bg)',borderBottom:'1px solid var(--border)'}}>
                                <Hash size={11} color="var(--muted)" style={{flexShrink:0}}/>
                                <span style={{flex:1,fontSize:12,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{sub.name}</span>
                                <span className="timer-display" style={{fontSize:11,color:'var(--muted)'}} className="hide-sm">
                                  {sub.hourly_rate!=null?`${parseFloat(sub.hourly_rate).toFixed(2)}/hr`:'inherit'}
                                </span>
                                <div style={{display:'flex',gap:3}}>
                                  <button className="btn btn-ghost btn-icon btn-sm" onClick={()=>setModal({type:'subtask',taskId:task.id,data:sub,defaultRate:task.hourly_rate??proj.hourly_rate})}><Edit2 size={11}/></button>
                                  <button className="btn btn-ghost btn-icon btn-sm" style={{color:'var(--red)'}} onClick={()=>delSub(sub.id,task.id)}><Trash2 size={11}/></button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {modal?.type==='project'&&<Modal title={modal.data?'Edit Project':'New Project'} onClose={()=>setModal(null)}><ProjectForm initial={modal.data} onSave={saveProject} onClose={()=>setModal(null)}/></Modal>}
      {modal?.type==='task'&&<Modal title={modal.data?'Edit Task':'Add Task'} onClose={()=>setModal(null)}><TaskForm projectId={modal.projectId} initial={modal.data} onSave={saveTask} onClose={()=>setModal(null)} defaultRate={modal.defaultRate}/></Modal>}
      {modal?.type==='subtask'&&<Modal title={modal.data?'Edit Subtask':'Add Subtask'} onClose={()=>setModal(null)}><SubtaskForm taskId={modal.taskId} initial={modal.data} onSave={saveSub} onClose={()=>setModal(null)} defaultRate={modal.defaultRate}/></Modal>}
    </div>
  );
}
