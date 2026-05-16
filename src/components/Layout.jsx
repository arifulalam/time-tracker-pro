import React, { useState, useEffect } from 'react';
import { LayoutDashboard, FolderKanban, Timer, List, BarChart3, Settings, Clock, Activity, ChevronRight } from 'lucide-react';

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function Layout({ children, currentView, onNavigate, activeEntry, api }) {
  const [elapsed, setElapsed] = useState(0);
  const [isElectron] = useState(() => typeof window !== 'undefined' && !!window.api);

  useEffect(() => {
    if (!activeEntry) { setElapsed(0); return; }
    const start = new Date(activeEntry.start_time).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [activeEntry?.id]);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'timer', label: 'Timer', icon: Timer },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
    { id: 'entries', label: 'Time Entries', icon: List },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#0a0a0a', overflow: 'hidden' }}>
      {/* Titlebar */}
      <div
        className="drag-region"
        style={{
          height: 40,
          background: '#0d0d0d',
          borderBottom: '1px solid #1a1a1a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: 16,
          paddingRight: 8,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 22, height: 22, background: '#f97316', borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Clock size={13} color="#000" strokeWidth={2.5} />
          </div>
          <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: 13, color: '#e5e5e5', letterSpacing: '-0.02em' }}>
            TimeTracker <span style={{ color: '#f97316' }}>Pro</span>
          </span>
        </div>

        {/* Active timer in titlebar */}
        {activeEntry && (
          <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }} onClick={() => onNavigate('timer')}>
            <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e' }} className="pulse-active" />
            <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 12, color: '#22c55e' }}>{formatTime(elapsed)}</span>
            <span style={{ fontSize: 11, color: '#737373', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeEntry.project_name}
            </span>
          </div>
        )}

        {/* Window controls - only on non-Mac or Electron */}
        {isElectron && api.platform !== 'darwin' && (
          <div className="no-drag" style={{ display: 'flex', gap: 2 }}>
            {[
              { label: '─', action: 'minimize', hover: '#2a2a2a' },
              { label: '□', action: 'maximize', hover: '#2a2a2a' },
              { label: '×', action: 'close', hover: '#ef4444' },
            ].map(({ label, action, hover }) => (
              <button
                key={action}
                onClick={() => api.window[action]?.()}
                style={{
                  width: 32, height: 28, background: 'transparent', border: 'none',
                  color: '#737373', cursor: 'pointer', fontSize: 14, display: 'flex',
                  alignItems: 'center', justifyContent: 'center', borderRadius: 4,
                  transition: 'all 0.1s',
                }}
                onMouseEnter={e => { e.target.style.background = hover; e.target.style.color = '#fff'; }}
                onMouseLeave={e => { e.target.style.background = 'transparent'; e.target.style.color = '#737373'; }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main content area */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Sidebar */}
        <div style={{
          width: 200,
          background: '#0d0d0d',
          borderRight: '1px solid #1a1a1a',
          display: 'flex',
          flexDirection: 'column',
          padding: '12px 8px',
          flexShrink: 0,
        }}>
          <nav style={{ flex: 1 }}>
            {navItems.map(({ id, label, icon: Icon }) => (
              <div
                key={id}
                className={`nav-item ${currentView === id ? 'active' : ''}`}
                onClick={() => onNavigate(id)}
              >
                <Icon size={16} />
                {label}
                {id === 'timer' && activeEntry && (
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', marginLeft: 'auto' }} />
                )}
              </div>
            ))}
          </nav>

          {/* Bottom status */}
          <div style={{ borderTop: '1px solid #1a1a1a', paddingTop: 12, marginTop: 8 }}>
            {activeEntry ? (
              <div
                style={{
                  padding: '8px 12px',
                  background: 'rgba(34,197,94,0.08)',
                  border: '1px solid rgba(34,197,94,0.15)',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
                onClick={() => onNavigate('timer')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <Activity size={12} color="#22c55e" />
                  <span style={{ fontSize: 11, color: '#22c55e', fontWeight: 500 }}>TRACKING</span>
                </div>
                <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 18, color: '#22c55e', fontWeight: 600 }}>
                  {formatTime(elapsed)}
                </div>
                <div style={{ fontSize: 11, color: '#737373', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeEntry.project_name}
                  {activeEntry.task_name && <span> › {activeEntry.task_name}</span>}
                </div>
              </div>
            ) : (
              <div style={{ padding: '8px 12px', color: '#404040', fontSize: 11, display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#404040' }} />
                Not tracking
              </div>
            )}
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {children}
        </div>
      </div>
    </div>
  );
}
