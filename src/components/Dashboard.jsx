import React, { useState, useEffect, useCallback } from 'react';
import { Clock, TrendingUp, DollarSign, FolderKanban, Play, ArrowRight, Activity } from 'lucide-react';

function fmt(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
function fmtElapsed(s) {
  return `${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor((s%3600)/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
}
function fmtCur(amount, cur = 'USD') {
  try { return new Intl.NumberFormat('en-US', { style:'currency', currency:cur, minimumFractionDigits:2 }).format(amount); }
  catch { return `$${(amount||0).toFixed(2)}`; }
}
function dateRange(type) {
  const now = new Date(), pad = n => String(n).padStart(2,'0');
  const f = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  if (type === 'today') { const t = f(now); return { start:t, end:t }; }
  if (type === 'week')  { const s = new Date(now); s.setDate(now.getDate()-now.getDay()); return { start:f(s), end:f(now) }; }
  if (type === 'month') { return { start:f(new Date(now.getFullYear(),now.getMonth(),1)), end:f(now) }; }
}

function StatCard({ label, value, sub, icon: Icon, color }) {
  return (
    <div className="card" style={{ padding:'16px 18px' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
        <span className="label-caps">{label}</span>
        <div style={{ width:30, height:30, borderRadius:7, background:`${color}18`, display:'flex', alignItems:'center', justifyContent:'center' }}>
          <Icon size={15} color={color} />
        </div>
      </div>
      <div style={{ fontFamily:'Syne,sans-serif', fontSize:24, fontWeight:700, color:'var(--text)', lineHeight:1 }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:'var(--muted)', marginTop:5 }}>{sub}</div>}
    </div>
  );
}

export default function Dashboard({ api, projects, activeEntry, onNavigate, onEntryChange }) {
  const [stats,   setStats]   = useState({ today:0, week:0, month:0, todayAmt:0 });
  const [recent,  setRecent]  = useState([]);
  const [activity,setActivity]= useState({ score:0 });
  const [elapsed, setElapsed] = useState(0);

  const loadStats = useCallback(async () => {
    try {
      const [tod, wk, mo] = await Promise.all([
        api.entries.getAll(dateRange('today')),
        api.entries.getAll(dateRange('week')),
        api.entries.getAll(dateRange('month')),
      ]);
      const sum = arr => arr.filter(e=>e.end_time).reduce((a,e)=>a+(e.duration||0),0);
      const amt = arr => arr.filter(e=>e.end_time).reduce((a,e)=>a+((e.duration||0)*(e.hourly_rate||0)/3600),0);
      setStats({ today:sum(tod), week:sum(wk), month:sum(mo), todayAmt:amt(tod) });
    } catch {}
  }, []);

  const loadRecent = useCallback(async () => {
    try { const e = await api.entries.getAll({ limit:8 }); setRecent(e.filter(e=>e.end_time)); } catch {}
  }, []);

  useEffect(() => {
    loadStats(); loadRecent();
    api.activity.getCurrent().then(setActivity).catch(()=>{});
    const iv = setInterval(() => api.activity.getCurrent().then(setActivity).catch(()=>{}), 5000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (!activeEntry) { setElapsed(0); return; }
    const start = new Date(activeEntry.start_time).getTime();
    const tick = () => setElapsed(Math.floor((Date.now()-start)/1000));
    tick(); const iv = setInterval(tick,1000); return ()=>clearInterval(iv);
  }, [activeEntry?.id]);

  const maxSec = Math.max(...projects.map(p=>p.total_seconds||0), 1);

  return (
    <div className="page-root">
      <div className="page-header">
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-sub">{new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}</div>
        </div>
      </div>

      <div className="page-body">
        {/* Active timer banner */}
        {activeEntry ? (
          <div onClick={()=>onNavigate('timer')} className="card-hover"
            style={{ background:'var(--green-dim)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:10, padding:'16px 20px', marginBottom:18, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'space-between', gap:12 }}>
            <div style={{ display:'flex', alignItems:'center', gap:14 }}>
              <div style={{ width:10, height:10, borderRadius:'50%', background:'var(--green)', flexShrink:0 }} className="pulse-active" />
              <div>
                <div className="timer-display" style={{ fontSize:32, fontWeight:600, color:'var(--green)', lineHeight:1 }}>{fmtElapsed(elapsed)}</div>
                <div style={{ fontSize:12, color:'var(--muted)', marginTop:4 }}>
                  <span style={{ color:activeEntry.project_color||'var(--accent)' }}>●</span>&nbsp;
                  {activeEntry.project_name}
                  {activeEntry.task_name && <> › <span style={{color:'var(--text-dim)'}}>{activeEntry.task_name}</span></>}
                </div>
              </div>
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:20 }}>
              <div style={{ textAlign:'right' }}>
                <div className="label-caps" style={{ marginBottom:5 }}>Activity</div>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <div style={{ width:64, height:5, background:'var(--border)', borderRadius:3 }}>
                    <div style={{ height:'100%', background:'var(--green)', borderRadius:3, width:`${activity.score}%`, transition:'width 1s ease' }} />
                  </div>
                  <span className="timer-display" style={{ fontSize:12, color:'var(--green)' }}>{activity.score}%</span>
                </div>
              </div>
              <ArrowRight size={16} color="var(--green)" />
            </div>
          </div>
        ) : (
          <div onClick={()=>onNavigate('timer')} className="card-hover"
            style={{ border:'1px dashed rgba(249,115,22,0.25)', borderRadius:10, padding:'13px 20px', marginBottom:18, cursor:'pointer', display:'flex', alignItems:'center', gap:12 }}>
            <Play size={16} color="var(--accent)" />
            <span style={{ fontSize:13, color:'var(--accent)' }}>Start tracking time…</span>
          </div>
        )}

        {/* Stat cards */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:12, marginBottom:20 }}>
          <StatCard label="Today's Hours" value={fmt(stats.today)} sub={fmtCur(stats.todayAmt)} icon={Clock}       color="#f97316" />
          <StatCard label="This Week"     value={fmt(stats.week)}  sub="hours tracked"           icon={TrendingUp}  color="#3b82f6" />
          <StatCard label="This Month"    value={fmt(stats.month)} sub="hours tracked"           icon={Activity}    color="#8b5cf6" />
          <StatCard label="Projects"      value={projects.length}  sub="active"                  icon={FolderKanban}color="#06b6d4" />
        </div>

        {/* Two columns */}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          {/* Recent entries */}
          <div className="card" style={{ overflow:'hidden', display:'flex', flexDirection:'column' }}>
            <div style={{ padding:'13px 16px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', flexShrink:0 }}>
              <span className="label-caps">Recent Entries</span>
              <button className="btn btn-ghost btn-sm" onClick={()=>onNavigate('entries')} style={{fontSize:11}}>View all</button>
            </div>
            <div style={{ overflow:'auto', flex:1 }}>
              {recent.length === 0 ? (
                <div style={{ padding:24, textAlign:'center', color:'var(--muted)', fontSize:12 }}>No entries yet</div>
              ) : recent.slice(0,7).map(e => (
                <div key={e.id} style={{ padding:'9px 16px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <div style={{ minWidth:0 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:6, marginBottom:2 }}>
                      <span style={{ width:6, height:6, borderRadius:'50%', background:e.project_color||'var(--accent)', display:'inline-block', flexShrink:0 }} />
                      <span style={{ fontSize:12, fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{e.project_name}</span>
                      {e.task_name && <span style={{ fontSize:11, color:'var(--muted)' }}>› {e.task_name}</span>}
                    </div>
                    <div style={{ fontSize:11, color:'var(--muted)' }}>
                      {new Date(e.start_time).toLocaleDateString()} ·&nbsp;
                      <span style={{ color:e.entry_type==='manual'?'var(--purple)':'var(--muted)' }}>
                        {e.entry_type==='manual'?'✎ manual':'⏱ auto'}
                      </span>
                    </div>
                  </div>
                  <span className="timer-display" style={{ fontSize:12, color:'var(--text-dim)', flexShrink:0 }}>{fmt(e.duration)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Projects */}
          <div className="card" style={{ overflow:'hidden', display:'flex', flexDirection:'column' }}>
            <div style={{ padding:'13px 16px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', flexShrink:0 }}>
              <span className="label-caps">Projects</span>
              <button className="btn btn-ghost btn-sm" onClick={()=>onNavigate('projects')} style={{fontSize:11}}>Manage</button>
            </div>
            <div style={{ overflow:'auto', flex:1 }}>
              {projects.length === 0 ? (
                <div style={{ padding:24, textAlign:'center', color:'var(--muted)', fontSize:12 }}>
                  No projects.&nbsp;<span style={{ color:'var(--accent)', cursor:'pointer' }} onClick={()=>onNavigate('projects')}>Create one</span>
                </div>
              ) : projects.map(p => (
                <div key={p.id} style={{ padding:'10px 16px', borderBottom:'1px solid var(--border)' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:5 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:7 }}>
                      <span style={{ width:8, height:8, borderRadius:'50%', background:p.color||'var(--accent)', display:'inline-block' }} />
                      <span style={{ fontSize:12, fontWeight:500 }}>{p.name}</span>
                    </div>
                    <span className="timer-display" style={{ fontSize:11, color:'var(--muted)' }}>{fmt(p.total_seconds||0)}</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width:`${((p.total_seconds||0)/maxSec)*100}%`, background:p.color||'var(--accent)' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
