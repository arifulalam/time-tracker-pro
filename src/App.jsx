import React, { useState, useEffect, useCallback } from 'react';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Projects from './components/Projects';
import Timer from './components/Timer';
import TimeEntries from './components/TimeEntries';
import Reports from './components/Reports';
import Settings from './components/Settings';
import { mockApi } from './mockApi';

// Use Electron API or mock API
const api = (typeof window !== 'undefined' && window.api) ? window.api : mockApi;

export { api };

export default function App() {
  const [view, setView] = useState('dashboard');
  const [activeEntry, setActiveEntry] = useState(null);
  const [projects, setProjects] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);

  const loadProjects = useCallback(async () => {
    try { setProjects(await api.projects.getAll()); } catch (e) { console.error(e); }
  }, []);

  const loadSettings = useCallback(async () => {
    try { setSettings(await api.settings.getAll()); } catch (e) { console.error(e); }
  }, []);

  const loadActiveEntry = useCallback(async () => {
    try { setActiveEntry(await api.entries.getActive()); } catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    Promise.all([loadProjects(), loadSettings(), loadActiveEntry()])
      .finally(() => setLoading(false));

    // Listen for screenshot events
    api.screenshots.onCaptured((data) => {
      // Refresh active entry activity score
      loadActiveEntry();
    });

    return () => {
      try { api.screenshots.removeCapturedListener(); } catch {}
    };
  }, []);

  const handleEntryChange = useCallback(async (entry) => {
    setActiveEntry(entry);
    await loadProjects(); // refresh totals
  }, []);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#0a0a0a', color: '#737373', fontFamily: 'IBM Plex Mono, monospace', fontSize: 13 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ color: '#f97316', fontSize: 24, marginBottom: 12, fontFamily: 'Syne, sans-serif', fontWeight: 700 }}>TTP</div>
          <div>initializing...</div>
        </div>
      </div>
    );
  }

  const views = {
    dashboard: <Dashboard api={api} projects={projects} activeEntry={activeEntry} onNavigate={setView} onEntryChange={handleEntryChange} />,
    projects: <Projects api={api} projects={projects} onProjectsChange={loadProjects} />,
    timer: <Timer api={api} projects={projects} activeEntry={activeEntry} onEntryChange={handleEntryChange} settings={settings} />,
    entries: <TimeEntries api={api} projects={projects} />,
    reports: <Reports api={api} projects={projects} settings={settings} />,
    settings: <Settings api={api} settings={settings} onSettingsChange={loadSettings} />,
  };

  return (
    <Layout
      currentView={view}
      onNavigate={setView}
      activeEntry={activeEntry}
      api={api}
    >
      <div className="fade-in" key={view}>
        {views[view]}
      </div>
    </Layout>
  );
}
