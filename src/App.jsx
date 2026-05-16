import React, { useState, useEffect, useCallback } from 'react';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Projects from './components/Projects';
import Timer from './components/Timer';
import TimeEntries from './components/TimeEntries';
import Reports from './components/Reports';
import Settings from './components/Settings';
import { mockApi } from './mockApi';

const api = (typeof window !== 'undefined' && window.api) ? window.api : mockApi;
export { api };

/* ─── Theme helper ──────────────────────────────────────────── */
function getSystemTheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(themeSetting) {
  const resolved = themeSetting === 'system' ? getSystemTheme() : (themeSetting || 'dark');
  document.documentElement.setAttribute('data-theme', resolved);
}

export default function App() {
  const [view, setView]               = useState('dashboard');
  const [activeEntry, setActiveEntry] = useState(null);
  const [projects, setProjects]       = useState([]);
  const [settings, setSettings]       = useState({});
  const [loading, setLoading]         = useState(true);
  const [theme, setTheme]             = useState('dark');

  /* ── Load everything on mount ─────────────────────────────── */
  const loadProjects    = useCallback(async () => { try { setProjects(await api.projects.getAll()); } catch {} }, []);
  const loadSettings    = useCallback(async () => { try { const s = await api.settings.getAll(); setSettings(s); return s; } catch {} }, []);
  const loadActiveEntry = useCallback(async () => { try { setActiveEntry(await api.entries.getActive()); } catch {} }, []);

  useEffect(() => {
    (async () => {
      const [, s] = await Promise.all([
        Promise.all([loadProjects(), loadActiveEntry()]),
        loadSettings(),
      ]);
      const t = s?.theme || 'dark';
      setTheme(t);
      applyTheme(t);
      setLoading(false);
    })();

    /* Listen for screenshot events */
    api.screenshots.onCaptured?.(() => loadActiveEntry());
    return () => { try { api.screenshots.removeCapturedListener?.(); } catch {} };
  }, []);

  /* ── Theme watcher for system preference changes ──────────── */
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyTheme('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  /* ── Track keyboard + click events in renderer ────────────── */
  /* Only fires IPC when timer is active (activeEntry exists)    */
  useEffect(() => {
    if (!activeEntry) return;
    const onKey   = () => api.activity?.reportKeypress?.();
    const onClick = () => api.activity?.reportClick?.();
    document.addEventListener('keydown', onKey,   true);
    document.addEventListener('mousedown', onClick, true);
    return () => {
      document.removeEventListener('keydown', onKey,   true);
      document.removeEventListener('mousedown', onClick, true);
    };
  }, [activeEntry?.id]);

  const handleEntryChange = useCallback(async (entry) => {
    setActiveEntry(entry);
    await loadProjects();
  }, []);

  const handleThemeChange = useCallback(async (newTheme) => {
    setTheme(newTheme);
    applyTheme(newTheme);
    await api.settings.set('theme', newTheme);
  }, []);

  const handleSettingsChange = useCallback(async () => {
    const s = await loadSettings();
    if (s?.theme) { setTheme(s.theme); applyTheme(s.theme); }
  }, [loadSettings]);

  if (loading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: 'var(--bg)',
        flexDirection: 'column', gap: 12,
      }}>
        <div style={{ width: 36, height: 36, border: '3px solid #1a1a1a', borderTop: '3px solid #f97316', borderRadius: '50%' }}
          className="spin" />
        <div style={{ color: '#525252', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 }}>
          initializing…
        </div>
      </div>
    );
  }

  const views = {
    dashboard: <Dashboard api={api} projects={projects} activeEntry={activeEntry} onNavigate={setView} onEntryChange={handleEntryChange} />,
    projects:  <Projects  api={api} projects={projects} onProjectsChange={loadProjects} />,
    timer:     <Timer     api={api} projects={projects} activeEntry={activeEntry} onEntryChange={handleEntryChange} settings={settings} />,
    entries:   <TimeEntries api={api} projects={projects} />,
    reports:   <Reports   api={api} projects={projects} settings={settings} />,
    settings:  <Settings  api={api} settings={settings} theme={theme} onThemeChange={handleThemeChange} onSettingsChange={handleSettingsChange} />,
  };

  return (
    <Layout currentView={view} onNavigate={setView} activeEntry={activeEntry} api={api}>
      <div className="fade-in" key={view} style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        {views[view]}
      </div>
    </Layout>
  );
}
