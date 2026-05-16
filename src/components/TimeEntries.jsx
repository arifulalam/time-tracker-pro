import React, { useState, useEffect, useCallback } from 'react';
import { Search, Filter, Trash2, Edit2, Camera, ChevronDown, Clock, DollarSign, X } from 'lucide-react';

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatElapsed(seconds) {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatCurrency(amount, currency = 'USD') {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount);
  } catch { return `${currency} ${amount.toFixed(2)}`; }
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function toDatetimeLocal(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function EditModal({ entry, projects, api, onSave, onClose }) {
  const [form, setForm] = useState({
    project_id: String(entry.project_id),
    task_id: entry.task_id ? String(entry.task_id) : '',
    subtask_id: entry.subtask_id ? String(entry.subtask_id) : '',
    start_time: toDatetimeLocal(entry.start_time),
    end_time: toDatetimeLocal(entry.end_time),
    notes: entry.notes || '',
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
          <h3 style={{ margin: 0, fontFamily: 'Syne, sans-serif', fontSize: 16, fontWeight: 700 }}>Edit Time Entry</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{ fontSize: 18 }}>×</button>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Project</label>
          <select className="input" value={form.project_id} onChange={e => { set('project_id', e.target.value); set('task_id', ''); set('subtask_id', ''); }}>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {tasks.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Task</label>
            <select className="input" value={form.task_id} onChange={e => { set('task_id', e.target.value); set('subtask_id', ''); }}>
              <option value="">None</option>
              {tasks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}
        {subtasks.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Subtask</label>
            <select className="input" value={form.subtask_id} onChange={e => set('subtask_id', e.target.value)}>
              <option value="">None</option>
              {subtasks.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div>
            <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Start Time</label>
            <input className="input" type="datetime-local" value={form.start_time} onChange={e => set('start_time', e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>End Time</label>
            <input className="input" type="datetime-local" value={form.end_time} onChange={e => set('end_time', e.target.value)} />
          </div>
        </div>
        {duration > 0 && (
          <div style={{ padding: '6px 12px', background: '#0d0d0d', borderRadius: 5, marginBottom: 12, fontSize: 12, color: '#737373' }}>
            Duration: <span style={{ color: '#e5e5e5', fontFamily: 'IBM Plex Mono, monospace' }}>{formatElapsed(duration)}</span>
          </div>
        )}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Notes</label>
          <textarea className="input" value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} style={{ resize: 'vertical' }} />
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={() => onSave({
            id: entry.id,
            project_id: parseInt(form.project_id),
            task_id: form.task_id ? parseInt(form.task_id) : null,
            subtask_id: form.subtask_id ? parseInt(form.subtask_id) : null,
            start_time: new Date(form.start_time).toISOString(),
            end_time: new Date(form.end_time).toISOString(),
            notes: form.notes,
          })}>Save Changes</button>
        </div>
      </div>
    </div>
  );
}

function ScreenshotModal({ entry, api, onClose }) {
  const [shots, setShots] = useState([]);
  useEffect(() => {
    api.screenshots.getByEntry(entry.id).then(setShots);
  }, [entry.id]);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width: 600, maxWidth: '90vw' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontFamily: 'Syne, sans-serif', fontSize: 16, fontWeight: 700 }}>
            Screenshots — {entry.project_name}
          </h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{ fontSize: 18 }}>×</button>
        </div>
        {shots.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px 0', color: '#525252', fontSize: 13 }}>No screenshots for this entry</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, maxHeight: '60vh', overflow: 'auto' }}>
            {shots.map(s => (
              <div key={s.id} style={{ borderRadius: 6, overflow: 'hidden', background: '#1a1a1a', border: '1px solid #2a2a2a', cursor: 'pointer' }}
                onClick={() => api.screenshots.open(s.file_path)}>
                <img src={`file://${s.thumbnail_path || s.file_path}`} alt="" style={{ width: '100%', height: 90, objectFit: 'cover', display: 'block' }}
                  onError={e => { e.target.style.background = '#2a2a2a'; e.target.style.height = '90px'; }} />
                <div style={{ padding: '5px 8px', display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 10, color: '#525252' }}>{new Date(s.captured_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span style={{ fontSize: 10, color: s.activity_score > 50 ? '#22c55e' : '#737373' }}>{Math.round(s.activity_score)}%</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Group entries by date
function groupByDate(entries) {
  const groups = {};
  entries.forEach(e => {
    const d = e.start_time ? e.start_time.slice(0, 10) : 'unknown';
    if (!groups[d]) groups[d] = [];
    groups[d].push(e);
  });
  return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
}

export default function TimeEntries({ api, projects }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ project_id: '', start_date: '', end_date: '', entry_type: '' });
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  const loadEntries = useCallback(async () => {
    setLoading(true);
    try {
      const f = {};
      if (filters.project_id) f.project_id = parseInt(filters.project_id);
      if (filters.start_date) f.start_date = filters.start_date;
      if (filters.end_date) f.end_date = filters.end_date;
      const data = await api.entries.getAll(f);
      setEntries(data.filter(e => e.end_time));
    } finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { loadEntries(); }, [loadEntries]);

  const filtered = entries.filter(e => {
    if (filters.entry_type && e.entry_type !== filters.entry_type) return false;
    if (search) {
      const q = search.toLowerCase();
      return (e.project_name || '').toLowerCase().includes(q) ||
             (e.task_name || '').toLowerCase().includes(q) ||
             (e.notes || '').toLowerCase().includes(q);
    }
    return true;
  });

  const grouped = groupByDate(filtered);
  const totalSeconds = filtered.reduce((a, e) => a + (e.duration || 0), 0);
  const totalAmount = filtered.reduce((a, e) => a + ((e.duration || 0) * (e.hourly_rate || 0) / 3600), 0);

  const handleDelete = async (id) => {
    if (!confirm('Delete this time entry?')) return;
    await api.entries.delete(id);
    await loadEntries();
  };

  const handleSaveEdit = async (data) => {
    await api.entries.update(data);
    setModal(null);
    await loadEntries();
  };

  const clearFilters = () => {
    setFilters({ project_id: '', start_date: '', end_date: '', entry_type: '' });
    setSearch('');
  };

  const hasFilters = filters.project_id || filters.start_date || filters.end_date || filters.entry_type || search;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ padding: '20px 24px 0', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 700, margin: 0 }}>Time Entries</h1>
            <p style={{ color: '#737373', fontSize: 13, margin: '4px 0 0' }}>
              {filtered.length} entries · {formatTime(totalSeconds)} · {formatCurrency(totalAmount)}
            </p>
          </div>
        </div>

        {/* Filters Bar */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 180px', minWidth: 160 }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#525252' }} />
            <input className="input" style={{ paddingLeft: 30 }} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search entries..." />
          </div>
          <select className="input" style={{ flex: '0 1 150px' }} value={filters.project_id} onChange={e => setFilters(f => ({ ...f, project_id: e.target.value }))}>
            <option value="">All Projects</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="input" style={{ flex: '0 1 130px' }} value={filters.entry_type} onChange={e => setFilters(f => ({ ...f, entry_type: e.target.value }))}>
            <option value="">All Types</option>
            <option value="auto">⏱ Automatic</option>
            <option value="manual">✎ Manual</option>
          </select>
          <input className="input" type="date" style={{ flex: '0 1 140px' }} value={filters.start_date} onChange={e => setFilters(f => ({ ...f, start_date: e.target.value }))} />
          <span style={{ color: '#525252', alignSelf: 'center', flexShrink: 0 }}>→</span>
          <input className="input" type="date" style={{ flex: '0 1 140px' }} value={filters.end_date} onChange={e => setFilters(f => ({ ...f, end_date: e.target.value }))} />
          {hasFilters && (
            <button className="btn btn-ghost btn-sm" onClick={clearFilters} style={{ flexShrink: 0 }}>
              <X size={13} /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: 'auto', padding: '0 24px 24px' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#525252' }}>Loading...</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#525252' }}>
            <Clock size={36} color="#333" style={{ marginBottom: 12 }} />
            <div style={{ fontSize: 14 }}>No entries found</div>
            {hasFilters && <div style={{ fontSize: 12, marginTop: 6 }}>Try clearing the filters</div>}
          </div>
        ) : (
          grouped.map(([date, dayEntries]) => {
            const dayTotal = dayEntries.reduce((a, e) => a + (e.duration || 0), 0);
            const dayAmount = dayEntries.reduce((a, e) => a + ((e.duration || 0) * (e.hourly_rate || 0) / 3600), 0);
            return (
              <div key={date} style={{ marginBottom: 16 }}>
                {/* Date header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, padding: '0 4px' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {formatDate(date + 'T00:00:00')}
                  </span>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    {dayAmount > 0 && <span style={{ fontSize: 11, color: '#525252', fontFamily: 'IBM Plex Mono, monospace' }}>{formatCurrency(dayAmount)}</span>}
                    <span style={{ fontSize: 12, color: '#a3a3a3', fontFamily: 'IBM Plex Mono, monospace' }}>{formatTime(dayTotal)}</span>
                  </div>
                </div>

                {/* Entries for this date */}
                <div className="card" style={{ overflow: 'hidden' }}>
                  {dayEntries.map((entry, idx) => {
                    const amount = (entry.duration || 0) * (entry.hourly_rate || 0) / 3600;
                    return (
                      <div
                        key={entry.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '11px 14px',
                          borderBottom: idx < dayEntries.length - 1 ? '1px solid #1a1a1a' : 'none',
                          gap: 12,
                          transition: 'background 0.1s',
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = '#141414'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        {/* Color + project */}
                        <div style={{ width: 3, height: 32, borderRadius: 2, background: entry.project_color || '#f97316', flexShrink: 0 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                            <span style={{ fontSize: 13, fontWeight: 500, color: '#e5e5e5', whiteSpace: 'nowrap' }}>{entry.project_name}</span>
                            {entry.task_name && <>
                              <span style={{ color: '#333', fontSize: 12 }}>›</span>
                              <span style={{ fontSize: 12, color: '#a3a3a3', whiteSpace: 'nowrap' }}>{entry.task_name}</span>
                            </>}
                            {entry.subtask_name && <>
                              <span style={{ color: '#333', fontSize: 12 }}>›</span>
                              <span style={{ fontSize: 12, color: '#737373', whiteSpace: 'nowrap' }}>{entry.subtask_name}</span>
                            </>}
                            <span className="badge" style={{
                              background: entry.entry_type === 'manual' ? 'rgba(139,92,246,0.12)' : 'rgba(249,115,22,0.1)',
                              color: entry.entry_type === 'manual' ? '#8b5cf6' : '#f97316',
                              fontSize: 9, padding: '1px 6px', flexShrink: 0,
                            }}>
                              {entry.entry_type === 'manual' ? '✎ MANUAL' : '⏱ AUTO'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span style={{ fontSize: 11, color: '#525252' }}>
                              {formatDateTime(entry.start_time)} – {formatDateTime(entry.end_time)}
                            </span>
                            {entry.notes && <span style={{ fontSize: 11, color: '#525252', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 200 }}>· {entry.notes}</span>}
                          </div>
                        </div>

                        {/* Activity */}
                        {entry.activity_score > 0 && (
                          <div style={{ textAlign: 'center', flexShrink: 0 }}>
                            <div style={{ fontSize: 11, color: entry.activity_score > 50 ? '#22c55e' : '#737373', fontFamily: 'IBM Plex Mono, monospace' }}>
                              {Math.round(entry.activity_score)}%
                            </div>
                            <div style={{ fontSize: 9, color: '#404040' }}>activity</div>
                          </div>
                        )}

                        {/* Amount */}
                        {entry.hourly_rate > 0 && (
                          <div style={{ textAlign: 'right', flexShrink: 0, minWidth: 70 }}>
                            <div style={{ fontSize: 12, color: '#a3a3a3', fontFamily: 'IBM Plex Mono, monospace' }}>{formatCurrency(amount, entry.currency)}</div>
                            <div style={{ fontSize: 9, color: '#404040' }}>{entry.hourly_rate}/hr</div>
                          </div>
                        )}

                        {/* Duration */}
                        <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 14, color: '#e5e5e5', fontWeight: 500, flexShrink: 0, minWidth: 55, textAlign: 'right' }}>
                          {formatTime(entry.duration || 0)}
                        </div>

                        {/* Actions */}
                        <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                          <button className="btn btn-ghost btn-icon btn-sm" title="View screenshots" onClick={() => setModal({ type: 'screenshots', entry })}>
                            <Camera size={13} />
                          </button>
                          <button className="btn btn-ghost btn-icon btn-sm" title="Edit" onClick={() => setModal({ type: 'edit', entry })}>
                            <Edit2 size={13} />
                          </button>
                          <button className="btn btn-ghost btn-icon btn-sm" title="Delete" style={{ color: '#ef4444' }} onClick={() => handleDelete(entry.id)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {modal?.type === 'edit' && (
        <EditModal entry={modal.entry} projects={projects} api={api} onSave={handleSaveEdit} onClose={() => setModal(null)} />
      )}
      {modal?.type === 'screenshots' && (
        <ScreenshotModal entry={modal.entry} api={api} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
