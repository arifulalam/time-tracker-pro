import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, FolderKanban, Timer, List, BarChart3,
  Settings, Activity, PanelLeftClose, PanelLeftOpen, Minimize2,
} from 'lucide-react';
import { LogoFull, AppIcon } from './Logo';

function fmt(s) {
  const h = String(Math.floor(s / 3600)).padStart(2, '0');
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const sc = String(s % 60).padStart(2, '0');
  return `${h}:${m}:${sc}`;
}

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'timer',     label: 'Timer',     icon: Timer },
  { id: 'projects',  label: 'Projects',  icon: FolderKanban },
  { id: 'entries',   label: 'Time Entries', icon: List },
  { id: 'reports',   label: 'Reports',   icon: BarChart3 },
  { id: 'settings',  label: 'Settings',  icon: Settings },
];

export default function Layout({ children, currentView, onNavigate, activeEntry, api }) {
  const [elapsed,   setElapsed]   = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const isElectron = typeof window !== 'undefined' && !!window.api;
  const isMac      = isElectron && api?.platform === 'darwin';

  useEffect(() => {
    if (!activeEntry) { setElapsed(0); return; }
    const start = new Date(activeEntry.start_time).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [activeEntry?.id]);

  const sidebarW = collapsed ? 52 : 196;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)', overflow: 'hidden' }}>

      {/* ── Titlebar ──────────────────────────────────────────── */}
      <div
        className="drag-region"
        style={{
          height: 42, flexShrink: 0,
          background: 'var(--titlebar-bg)',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: isMac ? 80 : 12,
          paddingRight: 8,
        }}
      >
        {/* Left: logo */}
        <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
          onClick={() => onNavigate('dashboard')}>
          {collapsed
            ? <AppIcon size={26} rounded />
            : <LogoFull size={15} />
          }
        </div>

        {/* Center: live timer pill */}
        {activeEntry && (
          <div
            className="no-drag"
            onClick={() => onNavigate('timer')}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '4px 12px', borderRadius: 20,
              background: 'var(--green-dim)',
              border: '1px solid rgba(34,197,94,0.2)',
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(34,197,94,0.18)'}
            onMouseLeave={e => e.currentTarget.style.background = 'var(--green-dim)'}
          >
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--green)' }}
              className="pulse-active" />
            <span className="timer-display" style={{ fontSize: 13, color: 'var(--green)', fontWeight: 500 }}>
              {fmt(elapsed)}
            </span>
            <span style={{ fontSize: 11, color: 'var(--muted)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeEntry.project_name}{activeEntry.task_name ? ` › ${activeEntry.task_name}` : ''}
            </span>
          </div>
        )}

        {/* Right: window controls */}
        <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {/* Sidebar toggle */}
          <button
            onClick={() => setCollapsed(c => !c)}
            className="btn btn-ghost btn-icon btn-sm"
            data-tip={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            style={{ color: 'var(--muted)' }}
          >
            {collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
          </button>

          {isElectron && !isMac && (
            <>
              {[
                { label: '─', action: 'minimize', tip: 'Minimize' },
                { label: '□', action: 'maximize', tip: 'Maximize' },
                { label: '✕', action: 'close',    tip: 'Close' },
              ].map(({ label, action, tip }) => (
                <button key={action}
                  onClick={() => api.window[action]?.()}
                  className={`btn btn-ghost btn-icon btn-sm no-drag`}
                  style={{ fontSize: action === 'close' ? 12 : 14, width: 32, height: 28, color: 'var(--muted)' }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = action === 'close' ? '#ef4444' : 'var(--surface2)';
                    e.currentTarget.style.color = '#fff';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--muted)';
                  }}
                >
                  {label}
                </button>
              ))}
            </>
          )}
        </div>
      </div>

      {/* ── Body ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>

        {/* ── Sidebar ─────────────────────────────────────────── */}
        <div
          className={collapsed ? 'sidebar-collapsed' : ''}
          style={{
            width: sidebarW, flexShrink: 0,
            background: 'var(--sidebar-bg)',
            borderRight: '1px solid var(--border)',
            display: 'flex', flexDirection: 'column',
            padding: collapsed ? '10px 6px' : '10px 8px',
            transition: 'width 0.2s ease, padding 0.2s ease',
            overflow: 'hidden',
          }}
        >
          <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {NAV.map(({ id, label, icon: Icon }) => (
              <div key={id}
                className={`nav-item ${currentView === id ? 'active' : ''}`}
                onClick={() => onNavigate(id)}
                data-tip={collapsed ? label : undefined}
                style={{ justifyContent: collapsed ? 'center' : undefined }}
              >
                <Icon size={16} style={{ flexShrink: 0 }} />
                {!collapsed && <span className="nav-label" style={{ flex: 1 }}>{label}</span>}
                {!collapsed && id === 'timer' && activeEntry && (
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', flexShrink: 0 }} />
                )}
              </div>
            ))}
          </nav>

          {/* Bottom status */}
          {!collapsed && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 8 }}>
              {activeEntry ? (
                <div
                  onClick={() => onNavigate('timer')}
                  style={{
                    padding: '9px 11px', borderRadius: 6, cursor: 'pointer',
                    background: 'var(--green-dim)',
                    border: '1px solid rgba(34,197,94,0.15)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Activity size={11} color="var(--green)" />
                    <span style={{ fontSize: 10, color: 'var(--green)', fontWeight: 600, letterSpacing: '0.06em' }}>TRACKING</span>
                  </div>
                  <div className="timer-display" style={{ fontSize: 20, color: 'var(--green)', fontWeight: 600 }}>
                    {fmt(elapsed)}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {activeEntry.project_name}
                    {activeEntry.task_name && ` › ${activeEntry.task_name}`}
                  </div>
                </div>
              ) : (
                <div style={{ padding: '8px 11px', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--muted2)', flexShrink: 0 }} />
                  <span style={{ fontSize: 11, color: 'var(--muted2)' }}>Not tracking</span>
                </div>
              )}
            </div>
          )}
          {collapsed && activeEntry && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 8, display: 'flex', justifyContent: 'center' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--green)' }} className="pulse-active" />
            </div>
          )}
        </div>

        {/* ── Main content ─────────────────────────────────────── */}
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          {children}
        </div>
      </div>
    </div>
  );
}
