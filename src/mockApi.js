// Mock API for running in browser without Electron
// Uses localStorage for persistence

const STORE_KEY = 'ttp_data';

function getStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : { projects: [], tasks: [], subtasks: [], entries: [], screenshots: [], settings: {} };
  } catch { return { projects: [], tasks: [], subtasks: [], entries: [], screenshots: [], settings: {} }; }
}

function saveStore(store) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {}
}

let idSeq = { projects: 100, tasks: 200, subtasks: 300, entries: 400, screenshots: 500 };
function nextId(type) { return ++idSeq[type]; }

const defaultSettings = {
  screenshot_enabled: 'true',
  screenshot_interval: '600',
  db_type: 'sqlite',
  currency: 'USD',
  theme: 'dark',
  minimize_to_tray: 'true',
  db_host: 'localhost',
  db_port: '3306',
  db_name: 'timetracker',
  db_user: '',
  db_password: '',
};

export const mockApi = {
  window: { minimize: () => {}, maximize: () => {}, close: () => {} },

  projects: {
    getAll: async () => {
      const s = getStore();
      return s.projects.filter(p => !p.is_archived).map(p => ({
        ...p,
        task_count: s.tasks.filter(t => t.project_id === p.id && !t.is_archived).length,
        total_seconds: s.entries.filter(e => e.project_id === p.id).reduce((a, e) => a + (e.duration || 0), 0),
      }));
    },
    create: async (data) => {
      const s = getStore();
      const p = { id: nextId('projects'), ...data, is_archived: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      s.projects.push(p); saveStore(s); return p;
    },
    update: async (data) => {
      const s = getStore();
      const i = s.projects.findIndex(p => p.id === data.id);
      if (i >= 0) { s.projects[i] = { ...s.projects[i], ...data }; saveStore(s); return s.projects[i]; }
    },
    delete: async (id) => {
      const s = getStore();
      const i = s.projects.findIndex(p => p.id === id);
      if (i >= 0) { s.projects[i].is_archived = 1; saveStore(s); } return { success: true };
    },
  },

  tasks: {
    getByProject: async (projectId) => {
      const s = getStore();
      return s.tasks.filter(t => t.project_id === projectId && !t.is_archived).map(t => ({
        ...t, subtask_count: s.subtasks.filter(st => st.task_id === t.id && !st.is_archived).length,
      }));
    },
    create: async (data) => {
      const s = getStore();
      const t = { id: nextId('tasks'), ...data, is_archived: 0, created_at: new Date().toISOString() };
      s.tasks.push(t); saveStore(s); return t;
    },
    update: async (data) => {
      const s = getStore();
      const i = s.tasks.findIndex(t => t.id === data.id);
      if (i >= 0) { s.tasks[i] = { ...s.tasks[i], ...data }; saveStore(s); return s.tasks[i]; }
    },
    delete: async (id) => {
      const s = getStore(); const i = s.tasks.findIndex(t => t.id === id);
      if (i >= 0) { s.tasks[i].is_archived = 1; saveStore(s); } return { success: true };
    },
  },

  subtasks: {
    getByTask: async (taskId) => {
      const s = getStore();
      return s.subtasks.filter(st => st.task_id === taskId && !st.is_archived);
    },
    create: async (data) => {
      const s = getStore();
      const st = { id: nextId('subtasks'), ...data, is_archived: 0, created_at: new Date().toISOString() };
      s.subtasks.push(st); saveStore(s); return st;
    },
    update: async (data) => {
      const s = getStore();
      const i = s.subtasks.findIndex(st => st.id === data.id);
      if (i >= 0) { s.subtasks[i] = { ...s.subtasks[i], ...data }; saveStore(s); return s.subtasks[i]; }
    },
    delete: async (id) => {
      const s = getStore(); const i = s.subtasks.findIndex(st => st.id === id);
      if (i >= 0) { s.subtasks[i].is_archived = 1; saveStore(s); } return { success: true };
    },
  },

  entries: {
    getActive: async () => {
      const s = getStore();
      const e = s.entries.find(e => !e.end_time);
      if (!e) return null;
      const p = s.projects.find(p => p.id === e.project_id);
      const t = s.tasks.find(t => t.id === e.task_id);
      const st = s.subtasks.find(st => st.id === e.subtask_id);
      return { ...e, project_name: p?.name, project_color: p?.color, task_name: t?.name, subtask_name: st?.name };
    },
    getAll: async (filters = {}) => {
      const s = getStore();
      let entries = s.entries;
      if (filters.project_id) entries = entries.filter(e => e.project_id === filters.project_id);
      if (filters.start_date) entries = entries.filter(e => e.start_time >= filters.start_date);
      if (filters.end_date) entries = entries.filter(e => e.start_time <= filters.end_date + 'T23:59:59');
      return entries.slice(0, filters.limit || 200).map(e => ({
        ...e,
        project_name: s.projects.find(p => p.id === e.project_id)?.name,
        project_color: s.projects.find(p => p.id === e.project_id)?.color,
        task_name: s.tasks.find(t => t.id === e.task_id)?.name,
        subtask_name: s.subtasks.find(st => st.id === e.subtask_id)?.name,
        currency: s.projects.find(p => p.id === e.project_id)?.currency || 'USD',
      })).sort((a, b) => b.start_time.localeCompare(a.start_time));
    },
    start: async (data) => {
      const s = getStore();
      // Stop running
      const running = s.entries.find(e => !e.end_time);
      if (running) {
        const dur = Math.floor((Date.now() - new Date(running.start_time)) / 1000);
        running.end_time = new Date().toISOString(); running.duration = dur;
      }
      const p = s.projects.find(p => p.id === data.project_id);
      const e = { id: nextId('entries'), ...data, start_time: new Date().toISOString(), end_time: null, duration: 0, entry_type: 'auto', activity_score: 0, hourly_rate: data.hourly_rate || p?.hourly_rate || 0, created_at: new Date().toISOString() };
      s.entries.push(e); saveStore(s); return e;
    },
    stop: async (id) => {
      const s = getStore();
      const e = s.entries.find(e => e.id === id);
      if (e) { e.end_time = new Date().toISOString(); e.duration = Math.floor((Date.now() - new Date(e.start_time)) / 1000); saveStore(s); }
      return e;
    },
    createManual: async (data) => {
      const s = getStore();
      const dur = Math.floor((new Date(data.end_time) - new Date(data.start_time)) / 1000);
      const p = s.projects.find(p => p.id === data.project_id);
      const e = { id: nextId('entries'), ...data, duration: dur, entry_type: 'manual', activity_score: 0, hourly_rate: p?.hourly_rate || 0, created_at: new Date().toISOString() };
      s.entries.push(e); saveStore(s); return e;
    },
    update: async (data) => {
      const s = getStore();
      const i = s.entries.findIndex(e => e.id === data.id);
      if (i >= 0) { s.entries[i] = { ...s.entries[i], ...data }; saveStore(s); return s.entries[i]; }
    },
    delete: async (id) => {
      const s = getStore();
      s.entries = s.entries.filter(e => e.id !== id); saveStore(s); return { success: true };
    },
  },

  screenshots: {
    getByEntry: async () => [],
    captureNow: async () => ({ success: false, message: 'Screenshot not available in browser mode' }),
    open: async () => {},
    getDir: async () => '~/screenshots',
    onCaptured: () => {},
    removeCapturedListener: () => {},
  },

  activity: {
    getCurrent:     async () => ({ score: Math.floor(Math.random() * 80 + 10), samples: 50, mouseEvents: 20, keyEvents: 5 }),
    reportKeypress: () => {},
    reportClick:    () => {},
  },

  settings: {
    getAll: async () => {
      const s = getStore();
      return { ...defaultSettings, ...s.settings };
    },
    set: async (key, value) => {
      const s = getStore();
      s.settings[key] = String(value); saveStore(s); return { success: true };
    },
    testDb: async () => ({ success: false, message: 'Not available in browser mode' }),
  },

  reports: {
    generate: async (filters) => {
      const s = getStore();
      let entries = s.entries.filter(e => e.end_time);
      if (filters.project_id) entries = entries.filter(e => e.project_id === filters.project_id);
      if (filters.start_date) entries = entries.filter(e => e.start_time >= filters.start_date);
      if (filters.end_date) entries = entries.filter(e => e.start_time <= filters.end_date + 'T23:59:59');

      const grouped = {};
      entries.forEach(e => {
        const key = `${e.project_id}-${e.task_id || 0}-${e.subtask_id || 0}`;
        if (!grouped[key]) {
          const p = s.projects.find(p => p.id === e.project_id);
          const t = s.tasks.find(t => t.id === e.task_id);
          const st = s.subtasks.find(st => st.id === e.subtask_id);
          grouped[key] = { project_id: e.project_id, project_name: p?.name, project_color: p?.color, currency: p?.currency, task_id: e.task_id, task_name: t?.name, subtask_id: e.subtask_id, subtask_name: st?.name, total_seconds: 0, amount: 0, entry_count: 0, hourly_rate: e.hourly_rate };
        }
        grouped[key].total_seconds += e.duration || 0;
        grouped[key].amount += ((e.duration || 0) * (e.hourly_rate || 0)) / 3600;
        grouped[key].entry_count++;
      });

      const daily = {};
      entries.forEach(e => {
        const d = e.start_time.slice(0, 10);
        if (!daily[d]) daily[d] = { date: d, total_seconds: 0, amount: 0 };
        daily[d].total_seconds += e.duration || 0;
        daily[d].amount += ((e.duration || 0) * (e.hourly_rate || 0)) / 3600;
      });

      return { rows: Object.values(grouped), daily: Object.values(daily).sort((a, b) => a.date.localeCompare(b.date)) };
    },
  },

  dialog: { openPath: async () => null },
  platform: 'web',
  isElectron: false,
};
