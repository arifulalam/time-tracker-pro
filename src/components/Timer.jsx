import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Play, Square, Camera, Activity, Clock, Plus, Edit, ChevronRight } from 'lucide-react';

function formatElapsed(seconds) {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatTime(s) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function toDatetimeLocal(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ManualEntryModal({ projects, api, onSave, onClose }) {
  const [form, setForm] = useState({
    project_id: projects[0]?.id || '',
    task_id: '',
    subtask_id: '',
    start_time: toDatetimeLocal(new Date(Date.now() - 3600000)),
    end_time: toDatetimeLocal(new Date()),
    notes: '',
  });
  const [tasks, setTasks] = useState([]);
  const [subtasks, setSubtasks] = useState([]);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    if (form.project_id) api.tasks.getByProject(parseInt(form.project_id)).then(setTasks);
  }, [form.project_id]);

  useEffect(() => {
    if (form.task_id) api.subtasks.getByTask(parseInt(form.task_id)).then(setSubtasks);
    else setSubtasks([]);
  }, [form.task_id]);

  const duration = Math.max(0, Math.floor((new Date(form.end_time) - new Date(form.start_time)) / 1000));

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontFamily: 'Syne, sans-serif', fontSize: 16, fontWeight: 700 }}>
            <span style={{ color: '#8b5cf6' }}>✎</span> Add Manual Entry
          </h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{ fontSize: 18 }}>×</button>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Project *</label>
          <select className="input" value={form.project_id} onChange={e => { set('project_id', e.target.value); set('task_id', ''); set('subtask_id', ''); }}>
            <option value="">Select project...</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        {tasks.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Task</label>
            <select className="input" value={form.task_id} onChange={e => { set('task_id', e.target.value); set('subtask_id', ''); }}>
              <option value="">No specific task</option>
              {tasks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}

        {subtasks.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Subtask</label>
            <select className="input" value={form.subtask_id} onChange={e => set('subtask_id', e.target.value)}>
              <option value="">No specific subtask</option>
              {subtasks.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
          <div>
            <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Start Time *</label>
            <input className="input" type="datetime-local" value={form.start_time} onChange={e => set('start_time', e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>End Time *</label>
            <input className="input" type="datetime-local" value={form.end_time} onChange={e => set('end_time', e.target.value)} />
          </div>
        </div>

        {duration > 0 && (
          <div style={{ padding: '8px 12px', background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.15)', borderRadius: 6, marginBottom: 14, fontSize: 12 }}>
            Duration: <span style={{ color: '#8b5cf6', fontFamily: 'IBM Plex Mono, monospace', fontWeight: 600 }}>{formatElapsed(duration)}</span>
            <span style={{ color: '#525252' }}> · {formatTime(duration)}</span>
          </div>
        )}

        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Notes</label>
          <textarea className="input" value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="What did you work on?" rows={2} style={{ resize: 'vertical' }} />
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            style={{ background: '#8b5cf6' }}
            onClick={() => {
              if (!form.project_id || !form.start_time || !form.end_time) return;
              onSave({
                ...form,
                project_id: parseInt(form.project_id),
                task_id: form.task_id ? parseInt(form.task_id) : null,
                subtask_id: form.subtask_id ? parseInt(form.subtask_id) : null,
                start_time: new Date(form.start_time).toISOString(),
                end_time: new Date(form.end_time).toISOString(),
              });
            }}
            disabled={!form.project_id || duration <= 0}
          >
            Save Entry
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Timer({ api, projects, activeEntry, onEntryChange, settings }) {
  const [elapsed, setElapsed] = useState(0);
  const [selection, setSelection] = useState({ project_id: '', task_id: '', subtask_id: '', notes: '' });
  const [tasks, setTasks] = useState([]);
  const [subtasks, setSubtasks] = useState([]);
  const [activity, setActivity] = useState({ score: 0 });
  const [screenshots, setScreenshots] = useState([]);
  const [showManual, setShowManual] = useState(false);
  const [recentEntries, setRecentEntries] = useState([]);

  const set = (k, v) => setSelection(s => ({ ...s, [k]: v }));

  useEffect(() => {
    if (!activeEntry) { setElapsed(0); return; }
    const start = new Date(activeEntry.start_time).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [activeEntry?.id]);

  useEffect(() => {
    if (selection.project_id) api.tasks.getByProject(parseInt(selection.project_id)).then(setTasks);
    else setTasks([]);
    set('task_id', '');
    set('subtask_id', '');
  }, [selection.project_id]);

  useEffect(() => {
    if (selection.task_id) api.subtasks.getByTask(parseInt(selection.task_id)).then(setSubtasks);
    else setSubtasks([]);
    set('subtask_id', '');
  }, [selection.task_id]);

  useEffect(() => {
    const iv = setInterval(async () => {
      const a = await api.activity.getCurrent();
      setActivity(a);
    }, 3000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (activeEntry) loadScreenshots(activeEntry.id);
  }, [activeEntry?.id]);

  useEffect(() => {
    loadRecentEntries();
  }, [activeEntry]);

  const loadScreenshots = async (id) => {
    const shots = await api.screenshots.getByEntry(id);
    setScreenshots(shots);
  };

  const loadRecentEntries = async () => {
    const e = await api.entries.getAll({ limit: 5 });
    setRecentEntries(e.filter(x => x.end_time).slice(0, 5));
  };

  const handleStart = async () => {
    if (!selection.project_id) return;
    const entry = await api.entries.start({
      project_id: parseInt(selection.project_id),
      task_id: selection.task_id ? parseInt(selection.task_id) : null,
      subtask_id: selection.subtask_id ? parseInt(selection.subtask_id) : null,
      notes: selection.notes,
    });
    await onEntryChange(entry);
  };

  const handleStop = async () => {
    if (!activeEntry) return;
    await api.entries.stop(activeEntry.id);
    await onEntryChange(null);
    loadRecentEntries();
  };

  const handleManualSave = async (data) => {
    await api.entries.createManual(data);
    setShowManual(false);
    loadRecentEntries();
    await onEntryChange(activeEntry);
  };

  const handleCaptureNow = async () => {
    await api.screenshots.captureNow();
    if (activeEntry) loadScreenshots(activeEntry.id);
  };

  const selectedProject = projects.find(p => p.id === parseInt(selection.project_id));
  const intervalMin = Math.round(parseInt(settings?.screenshot_interval || '600') / 60);

  return (
    <div style={{ padding: 24, overflow: 'auto', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 700, margin: 0 }}>Time Tracker</h1>
          <p style={{ color: '#737373', fontSize: 13, margin: '4px 0 0' }}>Screenshot interval: every ~{intervalMin} min</p>
        </div>
        <button className="btn btn-secondary" onClick={() => setShowManual(true)}>
          <Edit size={14} /> Manual Entry
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}>
        {/* Left: Timer */}
        <div>
          {/* Big Timer Display */}
          <div className="card glow-green" style={{
            padding: '32px',
            marginBottom: 16,
            background: activeEntry ? 'rgba(34,197,94,0.04)' : 'rgba(249,115,22,0.03)',
            borderColor: activeEntry ? 'rgba(34,197,94,0.2)' : '#242424',
            textAlign: 'center',
          }}>
            <div className="timer-display" style={{ fontSize: 72, fontWeight: 600, color: activeEntry ? '#22c55e' : '#525252', lineHeight: 1, letterSpacing: '-0.04em' }}>
              {formatElapsed(elapsed)}
            </div>

            {activeEntry ? (
              <div style={{ marginTop: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: activeEntry.project_color, display: 'inline-block' }} />
                  <span style={{ fontSize: 14, fontWeight: 500, color: '#e5e5e5' }}>{activeEntry.project_name}</span>
                  {activeEntry.task_name && <><ChevronRight size={14} color="#525252" /><span style={{ fontSize: 13, color: '#a3a3a3' }}>{activeEntry.task_name}</span></>}
                  {activeEntry.subtask_name && <><ChevronRight size={14} color="#525252" /><span style={{ fontSize: 13, color: '#a3a3a3' }}>{activeEntry.subtask_name}</span></>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                  <span className="badge" style={{ background: 'rgba(34,197,94,0.1)', color: '#22c55e', fontSize: 10 }}>● AUTO</span>
                  <span style={{ fontSize: 11, color: '#525252' }}>· {new Date(activeEntry.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {activeEntry.hourly_rate > 0 && (
                    <span style={{ fontSize: 11, color: '#525252' }}>· {formatCurrency((elapsed * activeEntry.hourly_rate) / 3600, 'USD')}</span>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 8, fontSize: 13, color: '#525252' }}>Select a project and start tracking</div>
            )}
          </div>

          {/* Selection & Controls */}
          {!activeEntry && (
            <div className="card" style={{ padding: 20, marginBottom: 16 }}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Project</label>
                <select className="input" value={selection.project_id} onChange={e => set('project_id', e.target.value)}>
                  <option value="">Select project...</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              {tasks.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Task</label>
                  <select className="input" value={selection.task_id} onChange={e => set('task_id', e.target.value)}>
                    <option value="">No specific task</option>
                    {tasks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
              )}
              {subtasks.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Subtask</label>
                  <select className="input" value={selection.subtask_id} onChange={e => set('subtask_id', e.target.value)}>
                    <option value="">No specific subtask</option>
                    {subtasks.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              )}
              <div style={{ marginBottom: 16 }}>
                <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Notes</label>
                <input className="input" value={selection.notes} onChange={e => set('notes', e.target.value)} placeholder="What are you working on?" />
              </div>
            </div>
          )}

          {/* Action Button */}
          <div style={{ display: 'flex', gap: 10 }}>
            {!activeEntry ? (
              <button
                className="btn btn-success"
                onClick={handleStart}
                disabled={!selection.project_id}
                style={{ flex: 1, justifyContent: 'center', padding: '14px 0', fontSize: 15, fontWeight: 600, border: '1px solid rgba(34,197,94,0.3)', background: 'rgba(34,197,94,0.1)', color: '#22c55e', borderRadius: 8, opacity: selection.project_id ? 1 : 0.4, cursor: selection.project_id ? 'pointer' : 'not-allowed' }}
              >
                <Play size={18} fill="#22c55e" /> Start Tracking
              </button>
            ) : (
              <>
                <button
                  className="btn btn-danger"
                  onClick={handleStop}
                  style={{ flex: 1, justifyContent: 'center', padding: '14px 0', fontSize: 15, fontWeight: 600, border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.1)', color: '#ef4444', borderRadius: 8 }}
                >
                  <Square size={18} fill="#ef4444" /> Stop Tracking
                </button>
                <button className="btn btn-secondary" onClick={handleCaptureNow} style={{ padding: '14px 16px' }}>
                  <Camera size={16} />
                </button>
              </>
            )}
          </div>

          {/* Recent entries */}
          {recentEntries.length > 0 && (
            <div className="card" style={{ marginTop: 16, padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid #1a1a1a', fontSize: 11, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Recent — click to restart
              </div>
              {recentEntries.map(e => (
                <div
                  key={e.id}
                  className="card-hover"
                  style={{ padding: '10px 16px', borderBottom: '1px solid #111', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                  onClick={() => {
                    set('project_id', String(e.project_id));
                    if (e.task_id) set('task_id', String(e.task_id));
                    if (e.subtask_id) set('subtask_id', String(e.subtask_id));
                    if (e.notes) set('notes', e.notes);
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 6, height: 6, borderRadius: '50%', background: e.project_color, display: 'inline-block' }} />
                      <span style={{ fontSize: 12, fontWeight: 500 }}>{e.project_name}</span>
                      {e.task_name && <span style={{ fontSize: 11, color: '#525252' }}>› {e.task_name}</span>}
                    </div>
                    {e.notes && <div style={{ fontSize: 11, color: '#525252', marginTop: 2 }}>{e.notes}</div>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11, color: '#737373' }}>{formatTime(e.duration)}</span>
                    <Play size={12} color="#525252" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Activity + Screenshots */}
        <div>
          {/* Activity Monitor */}
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>
              <Activity size={12} style={{ display: 'inline', marginRight: 5 }} />Activity Monitor
            </div>
            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              <div style={{ fontSize: 48, fontFamily: 'IBM Plex Mono, monospace', fontWeight: 600, color: activity.score > 50 ? '#22c55e' : activity.score > 20 ? '#f97316' : '#525252', lineHeight: 1 }}>
                {activity.score}%
              </div>
              <div style={{ fontSize: 11, color: '#525252', marginTop: 6 }}>Current Activity Level</div>
            </div>
            <div style={{ height: 6, background: '#1a1a1a', borderRadius: 3, overflow: 'hidden', marginTop: 8 }}>
              <div style={{
                height: '100%',
                borderRadius: 3,
                background: activity.score > 50 ? '#22c55e' : activity.score > 20 ? '#f97316' : '#525252',
                width: `${activity.score}%`,
                transition: 'width 0.5s ease, background 0.5s ease',
              }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
              <div style={{ padding: '8px', background: '#0d0d0d', borderRadius: 5, textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontFamily: 'IBM Plex Mono, monospace', color: '#e5e5e5', fontWeight: 500 }}>{activity.mouseEvents || 0}</div>
                <div style={{ fontSize: 10, color: '#525252' }}>Mouse Events</div>
              </div>
              <div style={{ padding: '8px', background: '#0d0d0d', borderRadius: 5, textAlign: 'center' }}>
                <div style={{ fontSize: 16, fontFamily: 'IBM Plex Mono, monospace', color: '#e5e5e5', fontWeight: 500 }}>{screenshots.length}</div>
                <div style={{ fontSize: 10, color: '#525252' }}>Screenshots</div>
              </div>
            </div>
          </div>

          {/* Screenshots */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid #1a1a1a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                <Camera size={12} style={{ display: 'inline', marginRight: 5 }} />Screenshots
              </span>
              {activeEntry && (
                <button className="btn btn-ghost btn-sm btn-icon" onClick={handleCaptureNow} title="Capture now">
                  <Camera size={13} />
                </button>
              )}
            </div>
            <div style={{ padding: 12, maxHeight: 300, overflow: 'auto' }}>
              {screenshots.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px 0', color: '#525252', fontSize: 12 }}>
                  {activeEntry ? 'Screenshots will appear here automatically' : 'Start tracking to capture screenshots'}
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {screenshots.slice(0, 8).map(shot => (
                    <div
                      key={shot.id}
                      style={{ position: 'relative', borderRadius: 5, overflow: 'hidden', background: '#1a1a1a', cursor: 'pointer', border: '1px solid #2a2a2a' }}
                      onClick={() => api.screenshots.open(shot.file_path)}
                    >
                      <img
                        src={`file://${shot.thumbnail_path || shot.file_path}`}
                        alt="screenshot"
                        style={{ width: '100%', height: 70, objectFit: 'cover', display: 'block' }}
                        onError={e => { e.target.style.display = 'none'; }}
                      />
                      <div style={{ padding: '4px 6px', fontSize: 10, color: '#525252', display: 'flex', justifyContent: 'space-between' }}>
                        <span>{new Date(shot.captured_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <span style={{ color: shot.activity_score > 50 ? '#22c55e' : '#737373' }}>{Math.round(shot.activity_score)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showManual && <ManualEntryModal projects={projects} api={api} onSave={handleManualSave} onClose={() => setShowManual(false)} />}
    </div>
  );
}

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(amount);
}
