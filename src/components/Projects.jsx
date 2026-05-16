import React, { useState, useEffect, useCallback } from 'react';
import { Plus, ChevronRight, ChevronDown, Edit2, Trash2, DollarSign, FolderOpen, Tag, Hash } from 'lucide-react';

const COLORS = ['#f97316','#3b82f6','#22c55e','#8b5cf6','#ec4899','#06b6d4','#f59e0b','#ef4444','#14b8a6','#a855f7'];

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ margin: 0, fontFamily: 'Syne, sans-serif', fontSize: 16, fontWeight: 700 }}>{title}</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} style={{ fontSize: 18, lineHeight: 1 }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ProjectForm({ initial, onSave, onClose }) {
  const [form, setForm] = useState({ name: '', description: '', hourly_rate: '', currency: 'USD', color: '#f97316', ...initial });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Project Name *</label>
        <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Website Redesign" autoFocus />
      </div>
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Description</label>
        <textarea className="input" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional description..." rows={2} style={{ resize: 'vertical' }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
        <div>
          <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Hourly Rate</label>
          <input className="input" type="number" min="0" step="0.01" value={form.hourly_rate} onChange={e => set('hourly_rate', e.target.value)} placeholder="0.00" />
        </div>
        <div>
          <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Currency</label>
          <select className="input" value={form.currency} onChange={e => set('currency', e.target.value)}>
            {['USD','EUR','GBP','BDT','INR','CAD','AUD','JPY','CNY','SGD','CHF'].map(c => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div style={{ marginBottom: 20 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 8 }}>Color</label>
        <div style={{ display: 'flex', gap: 8 }}>
          {COLORS.map(c => (
            <div key={c} onClick={() => set('color', c)} style={{
              width: 24, height: 24, borderRadius: '50%', background: c, cursor: 'pointer',
              border: form.color === c ? '2px solid #fff' : '2px solid transparent',
              boxShadow: form.color === c ? `0 0 0 1px ${c}` : 'none',
            }} />
          ))}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={() => { if (form.name.trim()) onSave(form); }} disabled={!form.name.trim()}>
          {initial?.id ? 'Update Project' : 'Create Project'}
        </button>
      </div>
    </div>
  );
}

function TaskForm({ projectId, initial, onSave, onClose, defaultRate }) {
  const [form, setForm] = useState({ name: '', description: '', hourly_rate: '', ...initial });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Task Name *</label>
        <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Frontend Development" autoFocus />
      </div>
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Description</label>
        <input className="input" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional..." />
      </div>
      <div style={{ marginBottom: 20 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>
          Hourly Rate <span style={{ color: '#525252' }}>(leave blank to inherit project rate: {defaultRate || 0})</span>
        </label>
        <input className="input" type="number" min="0" step="0.01" value={form.hourly_rate} onChange={e => set('hourly_rate', e.target.value)} placeholder={`Inherit (${defaultRate || 0})`} />
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={() => { if (form.name.trim()) onSave({ ...form, project_id: projectId }); }} disabled={!form.name.trim()}>
          {initial?.id ? 'Update Task' : 'Add Task'}
        </button>
      </div>
    </div>
  );
}

function SubtaskForm({ taskId, initial, onSave, onClose, defaultRate }) {
  const [form, setForm] = useState({ name: '', description: '', hourly_rate: '', ...initial });
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Subtask Name *</label>
        <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. UI Components" autoFocus />
      </div>
      <div style={{ marginBottom: 14 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>Description</label>
        <input className="input" value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional..." />
      </div>
      <div style={{ marginBottom: 20 }}>
        <label style={{ fontSize: 12, color: '#737373', display: 'block', marginBottom: 5 }}>
          Hourly Rate <span style={{ color: '#525252' }}>(leave blank to inherit: {defaultRate || 0})</span>
        </label>
        <input className="input" type="number" min="0" step="0.01" value={form.hourly_rate} onChange={e => set('hourly_rate', e.target.value)} placeholder={`Inherit (${defaultRate || 0})`} />
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={() => { if (form.name.trim()) onSave({ ...form, task_id: taskId }); }} disabled={!form.name.trim()}>
          {initial?.id ? 'Update Subtask' : 'Add Subtask'}
        </button>
      </div>
    </div>
  );
}

export default function Projects({ api, projects, onProjectsChange }) {
  const [expandedProjects, setExpandedProjects] = useState({});
  const [expandedTasks, setExpandedTasks] = useState({});
  const [tasksByProject, setTasksByProject] = useState({});
  const [subtasksByTask, setSubtasksByTask] = useState({});
  const [modal, setModal] = useState(null); // { type, data }
  const [loading, setLoading] = useState({});

  const toggleProject = useCallback(async (pid) => {
    setExpandedProjects(prev => {
      const next = { ...prev, [pid]: !prev[pid] };
      return next;
    });
    if (!tasksByProject[pid]) {
      const tasks = await api.tasks.getByProject(pid);
      setTasksByProject(prev => ({ ...prev, [pid]: tasks }));
    }
  }, [tasksByProject]);

  const toggleTask = useCallback(async (tid) => {
    setExpandedTasks(prev => ({ ...prev, [tid]: !prev[tid] }));
    if (!subtasksByTask[tid]) {
      const subs = await api.subtasks.getByTask(tid);
      setSubtasksByTask(prev => ({ ...prev, [tid]: subs }));
    }
  }, [subtasksByTask]);

  const loadTasks = async (pid) => {
    const tasks = await api.tasks.getByProject(pid);
    setTasksByProject(prev => ({ ...prev, [pid]: tasks }));
  };

  const loadSubtasks = async (tid) => {
    const subs = await api.subtasks.getByTask(tid);
    setSubtasksByTask(prev => ({ ...prev, [tid]: subs }));
  };

  const handleSaveProject = async (data) => {
    if (data.id) await api.projects.update({ ...data, hourly_rate: parseFloat(data.hourly_rate) || 0 });
    else await api.projects.create({ ...data, hourly_rate: parseFloat(data.hourly_rate) || 0 });
    await onProjectsChange();
    setModal(null);
  };

  const handleDeleteProject = async (id) => {
    if (!confirm('Archive this project? All time entries will be preserved.')) return;
    await api.projects.delete(id);
    await onProjectsChange();
  };

  const handleSaveTask = async (data) => {
    const payload = { ...data, hourly_rate: data.hourly_rate === '' ? null : parseFloat(data.hourly_rate) };
    if (data.id) await api.tasks.update(payload);
    else await api.tasks.create(payload);
    await loadTasks(data.project_id);
    await onProjectsChange();
    setModal(null);
  };

  const handleDeleteTask = async (tid, pid) => {
    if (!confirm('Delete this task?')) return;
    await api.tasks.delete(tid);
    await loadTasks(pid);
  };

  const handleSaveSubtask = async (data) => {
    const payload = { ...data, hourly_rate: data.hourly_rate === '' ? null : parseFloat(data.hourly_rate) };
    if (data.id) await api.subtasks.update(payload);
    else await api.subtasks.create(payload);
    const task = Object.values(tasksByProject).flat().find(t => t.id === data.task_id);
    if (task) { await loadSubtasks(data.task_id); await loadTasks(task.project_id); }
    setModal(null);
  };

  const handleDeleteSubtask = async (sid, tid) => {
    if (!confirm('Delete this subtask?')) return;
    await api.subtasks.delete(sid);
    await loadSubtasks(tid);
  };

  return (
    <div style={{ padding: 24, overflow: 'auto', height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 700, margin: 0 }}>Projects</h1>
          <p style={{ color: '#737373', fontSize: 13, margin: '4px 0 0' }}>{projects.length} project{projects.length !== 1 ? 's' : ''}</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal({ type: 'project' })}>
          <Plus size={14} /> New Project
        </button>
      </div>

      {projects.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#525252' }}>
          <FolderOpen size={40} color="#333" style={{ marginBottom: 12 }} />
          <div style={{ fontSize: 15, marginBottom: 6 }}>No projects yet</div>
          <div style={{ fontSize: 13, marginBottom: 16 }}>Create your first project to start tracking time</div>
          <button className="btn btn-primary" onClick={() => setModal({ type: 'project' })}>
            <Plus size={14} /> Create Project
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {projects.map(project => (
            <div key={project.id} className="card" style={{ overflow: 'hidden' }}>
              {/* Project Row */}
              <div
                style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
                onClick={() => toggleProject(project.id)}
              >
                <div style={{ color: '#525252', display: 'flex' }}>
                  {expandedProjects[project.id] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                </div>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: project.color }} />
                <span style={{ fontWeight: 600, fontSize: 14, flex: 1 }}>{project.name}</span>
                {project.description && <span style={{ fontSize: 12, color: '#525252', flex: 2 }}>{project.description}</span>}
                <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                  <span style={{ fontSize: 11, color: '#525252' }}>{project.task_count || 0} tasks</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <DollarSign size={12} color="#525252" />
                    <span style={{ fontSize: 12, color: '#a3a3a3', fontFamily: 'IBM Plex Mono, monospace' }}>
                      {parseFloat(project.hourly_rate || 0).toFixed(2)}/hr {project.currency}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }} onClick={e => e.stopPropagation()}>
                    <button className="btn btn-ghost btn-icon btn-sm tooltip" data-tip="Edit" onClick={() => setModal({ type: 'project', data: project })}>
                      <Edit2 size={13} />
                    </button>
                    <button className="btn btn-ghost btn-icon btn-sm tooltip" data-tip="Add Task"
                      onClick={() => setModal({ type: 'task', projectId: project.id, defaultRate: project.hourly_rate })}>
                      <Plus size={13} />
                    </button>
                    <button className="btn btn-ghost btn-icon btn-sm tooltip" data-tip="Delete" onClick={() => handleDeleteProject(project.id)}
                      style={{ color: '#ef4444' }}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Tasks */}
              {expandedProjects[project.id] && (
                <div style={{ borderTop: '1px solid #1a1a1a' }}>
                  {(tasksByProject[project.id] || []).map(task => (
                    <div key={task.id}>
                      <div
                        style={{ padding: '10px 16px 10px 36px', display: 'flex', alignItems: 'center', gap: 10, background: '#111', cursor: 'pointer', borderBottom: '1px solid #1a1a1a' }}
                        onClick={() => toggleTask(task.id)}
                      >
                        <div style={{ color: '#525252', display: 'flex' }}>
                          {expandedTasks[task.id] ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                        </div>
                        <Tag size={12} color="#525252" />
                        <span style={{ flex: 1, fontSize: 13 }}>{task.name}</span>
                        {task.description && <span style={{ fontSize: 11, color: '#525252', flex: 1 }}>{task.description}</span>}
                        <span style={{ fontSize: 11, color: '#525252' }}>{task.subtask_count || 0} subtasks</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <DollarSign size={11} color="#525252" />
                          <span style={{ fontSize: 11, color: '#737373', fontFamily: 'IBM Plex Mono, monospace' }}>
                            {task.hourly_rate != null ? `${parseFloat(task.hourly_rate).toFixed(2)}/hr` : `inherit (${project.hourly_rate})`}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 4 }} onClick={e => e.stopPropagation()}>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal({ type: 'task', projectId: project.id, data: task, defaultRate: project.hourly_rate })}><Edit2 size={12} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal({ type: 'subtask', taskId: task.id, data: null, defaultRate: task.hourly_rate ?? project.hourly_rate })}><Plus size={12} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" style={{ color: '#ef4444' }} onClick={() => handleDeleteTask(task.id, project.id)}><Trash2 size={12} /></button>
                        </div>
                      </div>

                      {/* Subtasks */}
                      {expandedTasks[task.id] && (
                        <div>
                          {(subtasksByTask[task.id] || []).map(sub => (
                            <div key={sub.id} style={{ padding: '8px 16px 8px 58px', display: 'flex', alignItems: 'center', gap: 10, background: '#0d0d0d', borderBottom: '1px solid #111' }}>
                              <Hash size={11} color="#525252" />
                              <span style={{ flex: 1, fontSize: 12 }}>{sub.name}</span>
                              {sub.description && <span style={{ fontSize: 11, color: '#525252' }}>{sub.description}</span>}
                              <span style={{ fontSize: 11, color: '#737373', fontFamily: 'IBM Plex Mono, monospace' }}>
                                {sub.hourly_rate != null ? `${parseFloat(sub.hourly_rate).toFixed(2)}/hr` : `inherit`}
                              </span>
                              <div style={{ display: 'flex', gap: 4 }}>
                                <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal({ type: 'subtask', taskId: task.id, data: sub, defaultRate: task.hourly_rate ?? project.hourly_rate })}><Edit2 size={11} /></button>
                                <button className="btn btn-ghost btn-icon btn-sm" style={{ color: '#ef4444' }} onClick={() => handleDeleteSubtask(sub.id, task.id)}><Trash2 size={11} /></button>
                              </div>
                            </div>
                          ))}
                          {(subtasksByTask[task.id] || []).length === 0 && (
                            <div style={{ padding: '8px 58px', fontSize: 11, color: '#404040', background: '#0d0d0d', borderBottom: '1px solid #111' }}>No subtasks</div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  {(tasksByProject[project.id] || []).length === 0 && (
                    <div style={{ padding: '12px 36px', fontSize: 12, color: '#404040', background: '#111' }}>No tasks — <span style={{ color: '#f97316', cursor: 'pointer' }} onClick={() => setModal({ type: 'task', projectId: project.id, defaultRate: project.hourly_rate })}>add one</span></div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      {modal?.type === 'project' && (
        <Modal title={modal.data ? 'Edit Project' : 'New Project'} onClose={() => setModal(null)}>
          <ProjectForm initial={modal.data} onSave={handleSaveProject} onClose={() => setModal(null)} />
        </Modal>
      )}
      {modal?.type === 'task' && (
        <Modal title={modal.data ? 'Edit Task' : 'Add Task'} onClose={() => setModal(null)}>
          <TaskForm projectId={modal.projectId} initial={modal.data} onSave={handleSaveTask} onClose={() => setModal(null)} defaultRate={modal.defaultRate} />
        </Modal>
      )}
      {modal?.type === 'subtask' && (
        <Modal title={modal.data ? 'Edit Subtask' : 'Add Subtask'} onClose={() => setModal(null)}>
          <SubtaskForm taskId={modal.taskId} initial={modal.data} onSave={handleSaveSubtask} onClose={() => setModal(null)} defaultRate={modal.defaultRate} />
        </Modal>
      )}
    </div>
  );
}
