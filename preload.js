const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Window controls
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
  },

  // Projects
  projects: {
    getAll: () => ipcRenderer.invoke('projects:getAll'),
    create: (data) => ipcRenderer.invoke('projects:create', data),
    update: (data) => ipcRenderer.invoke('projects:update', data),
    delete: (id) => ipcRenderer.invoke('projects:delete', id),
  },

  // Tasks
  tasks: {
    getByProject: (projectId) => ipcRenderer.invoke('tasks:getByProject', projectId),
    create: (data) => ipcRenderer.invoke('tasks:create', data),
    update: (data) => ipcRenderer.invoke('tasks:update', data),
    delete: (id) => ipcRenderer.invoke('tasks:delete', id),
  },

  // Subtasks
  subtasks: {
    getByTask: (taskId) => ipcRenderer.invoke('subtasks:getByTask', taskId),
    create: (data) => ipcRenderer.invoke('subtasks:create', data),
    update: (data) => ipcRenderer.invoke('subtasks:update', data),
    delete: (id) => ipcRenderer.invoke('subtasks:delete', id),
  },

  // Time entries
  entries: {
    getActive: () => ipcRenderer.invoke('entries:getActive'),
    getAll: (filters) => ipcRenderer.invoke('entries:getAll', filters),
    start: (data) => ipcRenderer.invoke('entries:start', data),
    stop: (id) => ipcRenderer.invoke('entries:stop', id),
    createManual: (data) => ipcRenderer.invoke('entries:createManual', data),
    update: (data) => ipcRenderer.invoke('entries:update', data),
    delete: (id) => ipcRenderer.invoke('entries:delete', id),
  },

  // Screenshots
  screenshots: {
    getByEntry: (entryId) => ipcRenderer.invoke('screenshots:getByEntry', entryId),
    captureNow: () => ipcRenderer.invoke('screenshots:captureNow'),
    open: (path) => ipcRenderer.invoke('screenshots:open', path),
    getDir: () => ipcRenderer.invoke('screenshots:getDir'),
    onCaptured: (cb) => ipcRenderer.on('screenshot:captured', (_, data) => cb(data)),
    removeCapturedListener: () => ipcRenderer.removeAllListeners('screenshot:captured'),
  },

  // Activity
  activity: {
    getCurrent:      () => ipcRenderer.invoke('activity:getCurrent'),
    reportKeypress:  () => ipcRenderer.send('activity:keypress'),
    reportClick:     () => ipcRenderer.send('activity:click'),
  },

  // Settings
  settings: {
    getAll: () => ipcRenderer.invoke('settings:getAll'),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
    testDb: (cfg) => ipcRenderer.invoke('settings:testDb', cfg),
  },

  // Reports
  reports: {
    generate: (filters) => ipcRenderer.invoke('reports:generate', filters),
  },

  // Dialog
  dialog: {
    openPath: () => ipcRenderer.invoke('dialog:openPath'),
  },

  // Platform info
  platform: process.platform,
  isElectron: true,
});
