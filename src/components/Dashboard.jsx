import React, { useState, useEffect, useCallback } from 'react';
import { Clock, TrendingUp, DollarSign, FolderKanban, Play, ArrowRight, Camera } from 'lucide-react';

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatCurrency(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount);
}

function formatElapsed(seconds) {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function getDateRange(type) {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  if (type === 'today') {
    const t = fmt(now);
    return { start: t, end: t };
  }
  if (type === 'week') {
    const day = now.getDay();
    const start = new Date(now); start.setDate(now.getDate() - day);
    const end = new Date(now); end.setDate(now.getDate() + (6 - day));
    return { start: fmt(start), end: fmt(end) };
  }
  if (type === 'month') {
    return { start: fmt(new Date(now.getFullYear(), now.getMonth(), 1)), end: fmt(new Date(now.getFullYear(), now.getMonth()+1, 0)) };
  }
}

export default function Dashboard({ api, projects, activeEntry, onNavigate, onEntryChange }) {
  const [stats, setStats] = useState({ today: 0, week: 0, month: 0, todayAmount: 0 });
  const [recentEntries, setRecentEntries] = useState([]);
  const [activity, setActivity] = useState({ score: 0 });
  const [elapsed, setElapsed] = useState(0);
  const [screenshotCount, setScreenshotCount] = useState(0);

  const loadStats = useCallback(async () => {
    try {
      const [today, week, month] = await Promise.all([
        api.entries.getAll({ ...getDateRange('today') }),
        api.entries.getAll({ ...getDateRange('week') }),
        api.entries.getAll({ ...getDateRange('month') }),
      ]);

      const sum = (arr) => arr.reduce((a, e) => a + (e.duration || 0), 0);
      const amount = (arr) => arr.reduce((a, e) => a + ((e.duration || 0) * (e.hourly_rate || 0) / 3600), 0);

      setStats({
        today: sum(today.filter(e => e.end_time)),
        week: sum(week.filter(e => e.end_time)),
        month: sum(month.filter(e => e.end_time)),
        todayAmount: amount(today.filter(e => e.end_time)),
      });
    } catch (e) { console.error(e); }
  }, []);

  const loadRecent = useCallback(async () => {
    try {
      const entries = await api.entries.getAll({ limit: 8 });
      setRecentEntries(entries.filter(e => e.end_time));
    } catch (e) { console.error(e); }
  }, []);

  const loadActivity = useCallback(async () => {
    try { setActivity(await api.activity.getCurrent()); } catch {}
  }, []);

  useEffect(() => {
    loadStats();
    loadRecent();
    loadActivity();
    const iv = setInterval(() => { loadActivity(); }, 5000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (!activeEntry) { setElapsed(0); return; }
    const start = new Date(activeEntry.start_time).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [activeEntry?.id]);

  const statCards = [
    { label: "Today's Hours", value: formatTime(stats.today || 0), icon: Clock, color: '#f97316', sub: `${formatCurrency(stats.todayAmount)}` },
    { label: 'This Week', value: formatTime(stats.week || 0), icon: TrendingUp, color: '#3b82f6', sub: '' },
    { label: 'This Month', value: formatTime(stats.month || 0), icon: BarIcon, color: '#8b5cf6', sub: '' },
    { label: 'Projects', value: projects.length, icon: FolderKanban, color: '#06b6d4', sub: 'active' },
  ];

  return (
    <div style={{ padding: 24, overflow: 'auto', height: '100%' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 700, margin: 0, color: '#e5e5e5' }}>Dashboard</h1>
        <p style={{ color: '#737373', fontSize: 13, margin: '4px 0 0' }}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Active Timer Banner */}
      {activeEntry ? (
        <div
          onClick={() => onNavigate('timer')}
          style={{
            background: 'rgba(34,197,94,0.07)',
            border: '1px solid rgba(34,197,94,0.2)',
            borderRadius: 10,
            padding: '16px 20px',
            marginBottom: 20,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transition: 'all 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(34,197,94,0.1)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(34,197,94,0.07)'}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ position: 'relative' }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#22c55e' }} className="pulse-active" />
            </div>
            <div>
              <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 28, fontWeight: 600, color: '#22c55e', lineHeight: 1 }}>
                {formatElapsed(elapsed)}
              </div>
              <div style={{ fontSize: 12, color: '#737373', marginTop: 3 }}>
                <span style={{ color: activeEntry.project_color || '#f97316' }}>●</span>&nbsp;
                {activeEntry.project_name}
                {activeEntry.task_name && <> › <span style={{ color: '#a3a3a3' }}>{activeEntry.task_name}</span></>}
                {activeEntry.subtask_name && <> › <span style={{ color: '#a3a3a3' }}>{activeEntry.subtask_name}</span></>}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: '#525252', marginBottom: 4 }}>Activity</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 60, height: 4, background: '#1a1a1a', borderRadius: 2 }}>
                  <div style={{ height: '100%', background: '#22c55e', borderRadius: 2, width: `${activity.score}%`, transition: 'width 1s ease' }} />
                </div>
                <span style={{ fontSize: 12, color: '#22c55e', fontFamily: 'IBM Plex Mono, monospace' }}>{activity.score}%</span>
              </div>
            </div>
            <ArrowRight size={16} color="#22c55e" />
          </div>
        </div>
      ) : (
        <div
          onClick={() => onNavigate('timer')}
          style={{
            background: 'rgba(249,115,22,0.05)',
            border: '1px dashed rgba(249,115,22,0.2)',
            borderRadius: 10,
            padding: '14px 20px',
            marginBottom: 20,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            transition: 'all 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(249,115,22,0.08)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(249,115,22,0.05)'}
        >
          <Play size={16} color="#f97316" />
          <span style={{ fontSize: 13, color: '#f97316' }}>Start tracking time...</span>
        </div>
      )}

      {/* Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        {statCards.map((card, i) => (
          <div key={i} className="card" style={{ padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
              <span style={{ fontSize: 11, color: '#525252', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{card.label}</span>
              <div style={{ width: 28, height: 28, borderRadius: 6, background: `${card.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <card.icon size={14} color={card.color} />
              </div>
            </div>
            <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 24, fontWeight: 700, color: '#e5e5e5', lineHeight: 1 }}>{card.value}</div>
            {card.sub && <div style={{ fontSize: 11, color: '#525252', marginTop: 4 }}>{card.sub}</div>}
          </div>
        ))}
      </div>

      {/* Two columns */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Recent Entries */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid #1a1a1a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#a3a3a3', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Recent Entries</span>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('entries')} style={{ fontSize: 11 }}>View all</button>
          </div>
          {recentEntries.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#525252', fontSize: 12 }}>No entries yet</div>
          ) : (
            recentEntries.slice(0, 6).map(entry => (
              <div key={entry.id} style={{ padding: '10px 16px', borderBottom: '1px solid #111', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: entry.project_color || '#f97316', display: 'inline-block' }} />
                    <span style={{ fontSize: 12, fontWeight: 500, color: '#e5e5e5' }}>{entry.project_name}</span>
                    {entry.task_name && <span style={{ fontSize: 11, color: '#525252' }}>› {entry.task_name}</span>}
                  </div>
                  <div style={{ fontSize: 11, color: '#525252' }}>
                    {new Date(entry.start_time).toLocaleDateString()}
                    &nbsp;·&nbsp;
                    <span style={{ color: entry.entry_type === 'manual' ? '#8b5cf6' : '#525252' }}>
                      {entry.entry_type === 'manual' ? '✎ manual' : '⏱ auto'}
                    </span>
                  </div>
                </div>
                <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 12, color: '#a3a3a3' }}>{formatTime(entry.duration)}</span>
              </div>
            ))
          )}
        </div>

        {/* Projects Overview */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid #1a1a1a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#a3a3a3', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Projects</span>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('projects')} style={{ fontSize: 11 }}>Manage</button>
          </div>
          {projects.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', color: '#525252', fontSize: 12 }}>
              No projects yet.{' '}
              <span style={{ color: '#f97316', cursor: 'pointer' }} onClick={() => onNavigate('projects')}>Create one</span>
            </div>
          ) : (
            projects.slice(0, 6).map(project => {
              const maxSec = Math.max(...projects.map(p => p.total_seconds || 0), 1);
              return (
                <div key={project.id} style={{ padding: '10px 16px', borderBottom: '1px solid #111' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: project.color || '#f97316', display: 'inline-block' }} />
                      <span style={{ fontSize: 12, fontWeight: 500, color: '#e5e5e5' }}>{project.name}</span>
                    </div>
                    <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11, color: '#737373' }}>
                      {formatTime(project.total_seconds || 0)}
                    </span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${((project.total_seconds || 0) / maxSec) * 100}%`, background: project.color || '#f97316' }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function BarIcon({ size, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  );
}
