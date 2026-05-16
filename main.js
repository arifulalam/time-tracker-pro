const { app, BrowserWindow, ipcMain, Tray, Menu, screen, nativeImage, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const isDev = process.argv.includes('--dev');

// ─── App Paths ────────────────────────────────────────────────────────────────
const USER_DATA = app.getPath('userData');
const SCREENSHOTS_DIR = path.join(USER_DATA, 'screenshots');
const DB_PATH = path.join(USER_DATA, 'timetracker.db');

if (!fs.existsSync(SCREENSHOTS_DIR)) fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

// ─── Database Setup (sql.js — pure JS/WASM, no native compilation) ───────────
// WHY sql.js: better-sqlite3 is a native C++ addon that needs to be compiled
// for each exact Node.js/Electron ABI. sql.js ships a pre-built WASM binary
// that works on any Node version (v12–v24+) without any compilation step.
let db = null;
let dbType = 'sqlite';
let externalPool = null;

// Locate the sql.js WASM file — works in dev (node_modules) and production (asar)
function getSqlJsWasmPath() {
  const candidates = [
    path.join(__dirname, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    path.join(process.resourcesPath || '', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0]; // fallback — let sql.js handle its own lookup
}

async function initSQLite() {
  const initSqlJs = require('sql.js');
  const SQL = await initSqlJs({ locateFile: () => getSqlJsWasmPath() });

  // Load existing DB file or create fresh
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  // Enable WAL & foreign keys via exec (sql.js uses exec for PRAGMAs)
  db.run('PRAGMA journal_mode = WAL');
  db.run('PRAGMA foreign_keys = ON');
  runMigrations();
  saveDb(); // persist the freshly created schema to disk
}

// Persist the in-memory sql.js database to the DB_PATH file
function saveDb() {
  try {
    if (!db) return;
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (e) { console.error('saveDb error:', e.message); }
}

function runMigrations() {
  // sql.js db.run() handles multi-statement SQL separated by semicolons
  db.run(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      hourly_rate REAL DEFAULT 0,
      currency TEXT DEFAULT 'USD',
      color TEXT DEFAULT '#f97316',
      is_archived INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      hourly_rate REAL,
      is_archived INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subtasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      hourly_rate REAL,
      is_archived INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS time_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      task_id INTEGER,
      subtask_id INTEGER,
      start_time TEXT NOT NULL,
      end_time TEXT,
      duration INTEGER DEFAULT 0,
      entry_type TEXT DEFAULT 'auto',
      notes TEXT DEFAULT '',
      activity_score REAL DEFAULT 0,
      hourly_rate REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL,
      FOREIGN KEY (subtask_id) REFERENCES subtasks(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS screenshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      time_entry_id INTEGER,
      file_path TEXT NOT NULL,
      thumbnail_path TEXT,
      window_title TEXT DEFAULT '',
      captured_at TEXT DEFAULT (datetime('now')),
      activity_score REAL DEFAULT 0,
      FOREIGN KEY (time_entry_id) REFERENCES time_entries(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    INSERT OR IGNORE INTO settings VALUES ('screenshot_enabled', 'true');
    INSERT OR IGNORE INTO settings VALUES ('screenshot_interval', '600');
    INSERT OR IGNORE INTO settings VALUES ('db_type', 'sqlite');
    INSERT OR IGNORE INTO settings VALUES ('currency', 'USD');
    INSERT OR IGNORE INTO settings VALUES ('theme', 'dark');
    INSERT OR IGNORE INTO settings VALUES ('minimize_to_tray', 'true');
    INSERT OR IGNORE INTO settings VALUES ('db_host', 'localhost');
    INSERT OR IGNORE INTO settings VALUES ('db_port', '3306');
    INSERT OR IGNORE INTO settings VALUES ('db_name', 'timetracker');
    INSERT OR IGNORE INTO settings VALUES ('db_user', '');
    INSERT OR IGNORE INTO settings VALUES ('db_password', '');
    INSERT OR IGNORE INTO settings VALUES ('db_mssql_instance', '');
  `);
}

// ─── External DB (MySQL / MSSQL) ──────────────────────────────────────────────
async function initMySQL(cfg) {
  const mysql = require('mysql2/promise');
  externalPool = await mysql.createPool({
    host: cfg.host, port: parseInt(cfg.port) || 3306,
    database: cfg.name, user: cfg.user, password: cfg.password,
    waitForConnections: true, connectionLimit: 5,
  });
  await externalPool.execute(`CREATE TABLE IF NOT EXISTS projects (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(255) NOT NULL, description TEXT, hourly_rate DOUBLE DEFAULT 0, currency VARCHAR(10) DEFAULT 'USD', color VARCHAR(20) DEFAULT '#f97316', is_archived TINYINT DEFAULT 0, created_at DATETIME DEFAULT NOW(), updated_at DATETIME DEFAULT NOW())`);
  // ... additional tables would be created here in production
}

async function initMSSQL(cfg) {
  const mssql = require('mssql');
  externalPool = await mssql.connect({
    server: cfg.host, port: parseInt(cfg.port) || 1433,
    database: cfg.name, user: cfg.user, password: cfg.password,
    options: { instanceName: cfg.instance || undefined, trustServerCertificate: true },
  });
}

// ─── DB Query Helpers (sql.js API) ────────────────────────────────────────────
// These three helpers keep the same call signature used by all IPC handlers,
// so nothing above or below this section needs to change.

function dbQuery(sql, params = []) {
  if (dbType !== 'sqlite') return [];
  try {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  } catch (e) {
    console.error('dbQuery error:', e.message, '\nSQL:', sql);
    return [];
  }
}

function dbGet(sql, params = []) {
  return dbQuery(sql, params)[0] ?? null;
}

function dbRun(sql, params = []) {
  if (dbType !== 'sqlite') return { lastInsertRowid: 0, changes: 0 };
  try {
    db.run(sql, params);
    // sql.js: retrieve last insert rowid and rows modified
    const rowidResult = db.exec('SELECT last_insert_rowid()');
    const lastInsertRowid = rowidResult[0]?.values[0]?.[0] ?? 0;
    const changes = db.getRowsModified();
    saveDb(); // flush WASM memory → disk after every mutation
    return { lastInsertRowid: Number(lastInsertRowid), changes };
  } catch (e) {
    console.error('dbRun error:', e.message, '\nSQL:', sql);
    return { lastInsertRowid: 0, changes: 0 };
  }
}

// ─── Activity Tracking ────────────────────────────────────────────────────────
let activityData = { mouseEvents: 0, keyEvents: 0, lastCursorPos: null, samples: 0 };

function resetActivity() {
  activityData = { mouseEvents: 0, keyEvents: 0, lastCursorPos: null, samples: 0 };
}

function sampleActivity() {
  if (!activeEntryId) return; // Only track while timer is running
  try {
    const pos = screen.getCursorScreenPoint();
    activityData.samples++;
    if (activityData.lastCursorPos) {
      const dx = Math.abs(pos.x - activityData.lastCursorPos.x);
      const dy = Math.abs(pos.y - activityData.lastCursorPos.y);
      if (dx > 3 || dy > 3) activityData.mouseEvents++;
    }
    activityData.lastCursorPos = pos;
  } catch (e) { /* silent */ }
}

function getActivityScore() {
  if (activityData.samples === 0) return 0;
  const mouseRatio = activityData.mouseEvents / activityData.samples;
  // Keyboard adds up to 30 bonus points (caps at 30)
  const keyBonus = Math.min(30, activityData.keyEvents * 3);
  return Math.min(100, Math.round(mouseRatio * 70 + keyBonus));
}

// ─── Screenshot Capture ───────────────────────────────────────────────────────
let screenshotTimer = null;
let activeEntryId = null;

function getScreenshotInterval() {
  const row = dbGet("SELECT value FROM settings WHERE key = 'screenshot_interval'");
  return row ? parseInt(row.value) * 1000 : 600000;
}

function scheduleNextScreenshot() {
  if (screenshotTimer) clearTimeout(screenshotTimer);
  const interval = getScreenshotInterval();
  // Randomize: capture within ±30% of the interval
  const jitter = interval * 0.3;
  const delay = interval + (Math.random() * jitter * 2 - jitter);
  screenshotTimer = setTimeout(async () => {
    await captureScreenshot();
    scheduleNextScreenshot();
  }, delay);
}

async function captureScreenshot() {
  try {
    const enabledRow = dbGet("SELECT value FROM settings WHERE key = 'screenshot_enabled'");
    if (!enabledRow || enabledRow.value !== 'true') return;
    if (!activeEntryId) return;

    const screenshot = require('screenshot-desktop');
    const imgBuffer = await screenshot({ format: 'png' });

    const ts = Date.now();
    const filename = `screenshot_${ts}.png`;
    const thumbname = `thumb_${ts}.png`;
    const filePath = path.join(SCREENSHOTS_DIR, filename);
    const thumbPath = path.join(SCREENSHOTS_DIR, thumbname);

    fs.writeFileSync(filePath, imgBuffer);

    // Create thumbnail using Jimp
    try {
      const Jimp = require('jimp');
      const img = await Jimp.read(imgBuffer);
      img.resize(320, Jimp.AUTO).quality(70).writeAsync(thumbPath);
    } catch (e) {
      fs.copyFileSync(filePath, thumbPath);
    }

    const score = getActivityScore();
    resetActivity();

    dbRun(
      `INSERT INTO screenshots (time_entry_id, file_path, thumbnail_path, captured_at, activity_score) VALUES (?,?,?,datetime('now'),?)`,
      [activeEntryId, filePath, thumbPath, score]
    );

    // Update entry activity score (rolling average)
    dbRun(
      `UPDATE time_entries SET activity_score = (activity_score * 0.7 + ? * 0.3) WHERE id = ?`,
      [score, activeEntryId]
    );

    mainWindow?.webContents.send('screenshot:captured', { id: activeEntryId, score });
  } catch (err) {
    console.error('Screenshot error:', err.message);
  }
}

// ─── Window ───────────────────────────────────────────────────────────────────
let mainWindow = null;
let tray = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
    show: false,
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist-renderer', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => mainWindow.show());

  mainWindow.on('close', (e) => {
    const row = dbGet("SELECT value FROM settings WHERE key = 'minimize_to_tray'");
    if (row?.value === 'true' && tray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  try {
    const iconPath = path.join(__dirname, 'src', 'assets', 'tray-icon.png');
    const icon = fs.existsSync(iconPath)
      ? nativeImage.createFromPath(iconPath)
      : nativeImage.createEmpty();
    tray = new Tray(icon.isEmpty() ? nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==') : icon);
    tray.setToolTip('TimeTracker Pro');
    const menu = Menu.buildFromTemplate([
      { label: 'Show App', click: () => mainWindow?.show() },
      { type: 'separator' },
      { label: 'Quit', click: () => { app.quit(); } },
    ]);
    tray.setContextMenu(menu);
    tray.on('double-click', () => mainWindow?.show());
  } catch (e) { console.error('Tray error:', e.message); }
}

// ─── IPC Handlers ─────────────────────────────────────────────────────────────

// Window controls
ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.on('window:close', () => mainWindow?.close());

// Projects
ipcMain.handle('projects:getAll', () =>
  dbQuery('SELECT p.*, (SELECT COUNT(*) FROM tasks WHERE project_id = p.id AND is_archived = 0) as task_count, (SELECT COALESCE(SUM(duration),0) FROM time_entries WHERE project_id = p.id) as total_seconds FROM projects p WHERE is_archived = 0 ORDER BY created_at DESC')
);
ipcMain.handle('projects:create', (_, data) => {
  const r = dbRun('INSERT INTO projects (name,description,hourly_rate,currency,color) VALUES (?,?,?,?,?)',
    [data.name, data.description || '', data.hourly_rate || 0, data.currency || 'USD', data.color || '#f97316']);
  return dbGet('SELECT * FROM projects WHERE id = ?', [r.lastInsertRowid]);
});
ipcMain.handle('projects:update', (_, data) => {
  dbRun('UPDATE projects SET name=?,description=?,hourly_rate=?,currency=?,color=?,updated_at=datetime("now") WHERE id=?',
    [data.name, data.description, data.hourly_rate, data.currency, data.color, data.id]);
  return dbGet('SELECT * FROM projects WHERE id = ?', [data.id]);
});
ipcMain.handle('projects:delete', (_, id) => {
  dbRun('UPDATE projects SET is_archived = 1 WHERE id = ?', [id]);
  return { success: true };
});

// Tasks
ipcMain.handle('tasks:getByProject', (_, projectId) =>
  dbQuery('SELECT t.*, (SELECT COUNT(*) FROM subtasks WHERE task_id = t.id AND is_archived = 0) as subtask_count FROM tasks t WHERE project_id = ? AND is_archived = 0 ORDER BY created_at ASC', [projectId])
);
ipcMain.handle('tasks:create', (_, data) => {
  const r = dbRun('INSERT INTO tasks (project_id,name,description,hourly_rate) VALUES (?,?,?,?)',
    [data.project_id, data.name, data.description || '', data.hourly_rate ?? null]);
  return dbGet('SELECT * FROM tasks WHERE id = ?', [r.lastInsertRowid]);
});
ipcMain.handle('tasks:update', (_, data) => {
  dbRun('UPDATE tasks SET name=?,description=?,hourly_rate=? WHERE id=?',
    [data.name, data.description, data.hourly_rate ?? null, data.id]);
  return dbGet('SELECT * FROM tasks WHERE id = ?', [data.id]);
});
ipcMain.handle('tasks:delete', (_, id) => {
  dbRun('UPDATE tasks SET is_archived = 1 WHERE id = ?', [id]);
  return { success: true };
});

// Subtasks
ipcMain.handle('subtasks:getByTask', (_, taskId) =>
  dbQuery('SELECT * FROM subtasks WHERE task_id = ? AND is_archived = 0 ORDER BY created_at ASC', [taskId])
);
ipcMain.handle('subtasks:create', (_, data) => {
  const r = dbRun('INSERT INTO subtasks (task_id,name,description,hourly_rate) VALUES (?,?,?,?)',
    [data.task_id, data.name, data.description || '', data.hourly_rate ?? null]);
  return dbGet('SELECT * FROM subtasks WHERE id = ?', [r.lastInsertRowid]);
});
ipcMain.handle('subtasks:update', (_, data) => {
  dbRun('UPDATE subtasks SET name=?,description=?,hourly_rate=? WHERE id=?',
    [data.name, data.description, data.hourly_rate ?? null, data.id]);
  return dbGet('SELECT * FROM subtasks WHERE id = ?', [data.id]);
});
ipcMain.handle('subtasks:delete', (_, id) => {
  dbRun('UPDATE subtasks SET is_archived = 1 WHERE id = ?', [id]);
  return { success: true };
});

// Time Entries
ipcMain.handle('entries:getActive', () =>
  dbGet(`SELECT e.*, p.name as project_name, p.color as project_color, t.name as task_name, s.name as subtask_name
         FROM time_entries e
         JOIN projects p ON e.project_id = p.id
         LEFT JOIN tasks t ON e.task_id = t.id
         LEFT JOIN subtasks s ON e.subtask_id = s.id
         WHERE e.end_time IS NULL LIMIT 1`)
);

ipcMain.handle('entries:getAll', (_, filters = {}) => {
  let sql = `SELECT e.*, p.name as project_name, p.color as project_color, p.currency,
             t.name as task_name, s.name as subtask_name
             FROM time_entries e
             JOIN projects p ON e.project_id = p.id
             LEFT JOIN tasks t ON e.task_id = t.id
             LEFT JOIN subtasks s ON e.subtask_id = s.id
             WHERE 1=1`;
  const params = [];
  if (filters.project_id) { sql += ' AND e.project_id = ?'; params.push(filters.project_id); }
  if (filters.task_id) { sql += ' AND e.task_id = ?'; params.push(filters.task_id); }
  if (filters.start_date) { sql += ' AND date(e.start_time) >= ?'; params.push(filters.start_date); }
  if (filters.end_date) { sql += ' AND date(e.start_time) <= ?'; params.push(filters.end_date); }
  sql += ' ORDER BY e.start_time DESC';
  if (filters.limit) { sql += ' LIMIT ?'; params.push(filters.limit); }
  return dbQuery(sql, params);
});

ipcMain.handle('entries:start', (_, data) => {
  // Stop any running entry first
  const running = dbGet("SELECT id FROM time_entries WHERE end_time IS NULL");
  if (running) {
    const now = new Date().toISOString();
    const entry = dbGet('SELECT start_time FROM time_entries WHERE id = ?', [running.id]);
    const dur = Math.floor((Date.now() - new Date(entry.start_time).getTime()) / 1000);
    dbRun('UPDATE time_entries SET end_time=?, duration=? WHERE id=?', [now, dur, running.id]);
  }

  // Get effective hourly rate
  let rate = data.hourly_rate;
  if (!rate) {
    if (data.subtask_id) {
      const st = dbGet('SELECT hourly_rate FROM subtasks WHERE id=?', [data.subtask_id]);
      rate = st?.hourly_rate;
    }
    if (!rate && data.task_id) {
      const t = dbGet('SELECT hourly_rate FROM tasks WHERE id=?', [data.task_id]);
      rate = t?.hourly_rate;
    }
    if (!rate) {
      const p = dbGet('SELECT hourly_rate FROM projects WHERE id=?', [data.project_id]);
      rate = p?.hourly_rate || 0;
    }
  }

  const r = dbRun(
    'INSERT INTO time_entries (project_id,task_id,subtask_id,start_time,entry_type,notes,hourly_rate) VALUES (?,?,?,?,?,?,?)',
    [data.project_id, data.task_id || null, data.subtask_id || null,
     new Date().toISOString(), 'auto', data.notes || '', rate]
  );
  activeEntryId = r.lastInsertRowid;
  scheduleNextScreenshot();
  return dbGet('SELECT * FROM time_entries WHERE id = ?', [r.lastInsertRowid]);
});

ipcMain.handle('entries:stop', (_, id) => {
  const now = new Date().toISOString();
  const entry = dbGet('SELECT start_time FROM time_entries WHERE id = ?', [id]);
  if (!entry) return null;
  const dur = Math.floor((Date.now() - new Date(entry.start_time).getTime()) / 1000);
  dbRun('UPDATE time_entries SET end_time=?, duration=? WHERE id=?', [now, dur, id]);
  activeEntryId = null;
  if (screenshotTimer) { clearTimeout(screenshotTimer); screenshotTimer = null; }
  return dbGet('SELECT * FROM time_entries WHERE id = ?', [id]);
});

ipcMain.handle('entries:createManual', (_, data) => {
  const start = new Date(data.start_time);
  const end = new Date(data.end_time);
  const dur = Math.floor((end - start) / 1000);

  let rate = 0;
  if (data.subtask_id) {
    const st = dbGet('SELECT hourly_rate FROM subtasks WHERE id=?', [data.subtask_id]);
    rate = st?.hourly_rate;
  }
  if (!rate && data.task_id) {
    const t = dbGet('SELECT hourly_rate FROM tasks WHERE id=?', [data.task_id]);
    rate = t?.hourly_rate;
  }
  if (!rate) {
    const p = dbGet('SELECT hourly_rate FROM projects WHERE id=?', [data.project_id]);
    rate = p?.hourly_rate || 0;
  }

  const r = dbRun(
    'INSERT INTO time_entries (project_id,task_id,subtask_id,start_time,end_time,duration,entry_type,notes,hourly_rate) VALUES (?,?,?,?,?,?,?,?,?)',
    [data.project_id, data.task_id || null, data.subtask_id || null,
     data.start_time, data.end_time, dur, 'manual', data.notes || '', rate]
  );
  return dbGet('SELECT * FROM time_entries WHERE id = ?', [r.lastInsertRowid]);
});

ipcMain.handle('entries:update', (_, data) => {
  dbRun('UPDATE time_entries SET notes=?, project_id=?, task_id=?, subtask_id=? WHERE id=?',
    [data.notes, data.project_id, data.task_id || null, data.subtask_id || null, data.id]);
  return dbGet('SELECT * FROM time_entries WHERE id = ?', [data.id]);
});

ipcMain.handle('entries:delete', (_, id) => {
  dbRun('DELETE FROM time_entries WHERE id = ?', [id]);
  return { success: true };
});

// Screenshots
ipcMain.handle('screenshots:getByEntry', (_, entryId) =>
  dbQuery('SELECT * FROM screenshots WHERE time_entry_id = ? ORDER BY captured_at DESC', [entryId])
);

ipcMain.handle('screenshots:captureNow', async () => {
  await captureScreenshot();
  return { success: true };
});

ipcMain.handle('screenshots:open', (_, filePath) => {
  shell.openPath(filePath);
  return { success: true };
});

ipcMain.handle('screenshots:getDir', () => SCREENSHOTS_DIR);

// Activity — keyboard & click events reported from renderer (only fires when timer is active)
ipcMain.on('activity:keypress', () => { if (activeEntryId) activityData.keyEvents++; });
ipcMain.on('activity:click',    () => { if (activeEntryId) activityData.mouseEvents++; });

// Activity
ipcMain.handle('activity:getCurrent', () => ({
  score: getActivityScore(),
  samples: activityData.samples,
  mouseEvents: activityData.mouseEvents,
}));

// Settings
ipcMain.handle('settings:getAll', () => {
  const rows = dbQuery('SELECT key, value FROM settings');
  return rows.reduce((acc, r) => ({ ...acc, [r.key]: r.value }), {});
});

ipcMain.handle('settings:set', (_, key, value) => {
  dbRun('INSERT OR REPLACE INTO settings (key, value) VALUES (?,?)', [key, String(value)]);
  return { success: true };
});

ipcMain.handle('settings:testDb', async (_, cfg) => {
  try {
    if (cfg.type === 'mysql') {
      const mysql = require('mysql2/promise');
      const conn = await mysql.createConnection({ host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, database: cfg.name });
      await conn.ping();
      await conn.end();
    } else if (cfg.type === 'mssql') {
      const mssql = require('mssql');
      const pool = await mssql.connect({ server: cfg.host, port: parseInt(cfg.port), database: cfg.name, user: cfg.user, password: cfg.password, options: { trustServerCertificate: true } });
      await pool.close();
    }
    return { success: true, message: 'Connection successful!' };
  } catch (e) {
    return { success: false, message: e.message };
  }
});

// Reports
ipcMain.handle('reports:generate', (_, filters) => {
  let sql = `
    SELECT
      p.id as project_id, p.name as project_name, p.color as project_color, p.currency,
      t.id as task_id, t.name as task_name,
      s.id as subtask_id, s.name as subtask_name,
      e.entry_type,
      SUM(e.duration) as total_seconds,
      AVG(e.activity_score) as avg_activity,
      e.hourly_rate,
      SUM(e.duration) * e.hourly_rate / 3600.0 as amount,
      COUNT(e.id) as entry_count,
      MIN(e.start_time) as first_entry,
      MAX(e.start_time) as last_entry
    FROM time_entries e
    JOIN projects p ON e.project_id = p.id
    LEFT JOIN tasks t ON e.task_id = t.id
    LEFT JOIN subtasks s ON e.subtask_id = s.id
    WHERE e.end_time IS NOT NULL
  `;
  const params = [];
  if (filters.project_id) { sql += ' AND e.project_id = ?'; params.push(filters.project_id); }
  if (filters.start_date) { sql += ' AND date(e.start_time) >= ?'; params.push(filters.start_date); }
  if (filters.end_date) { sql += ' AND date(e.start_time) <= ?'; params.push(filters.end_date); }
  if (filters.entry_type) { sql += ' AND e.entry_type = ?'; params.push(filters.entry_type); }

  sql += ` GROUP BY p.id, t.id, s.id, e.hourly_rate ORDER BY p.name, t.name, s.name`;

  const rows = dbQuery(sql, params);

  // Daily breakdown
  let dailySql = `
    SELECT date(e.start_time) as date, SUM(e.duration) as total_seconds,
           SUM(e.duration * e.hourly_rate / 3600.0) as amount
    FROM time_entries e WHERE e.end_time IS NOT NULL
  `;
  const dailyParams = [];
  if (filters.start_date) { dailySql += ' AND date(e.start_time) >= ?'; dailyParams.push(filters.start_date); }
  if (filters.end_date) { dailySql += ' AND date(e.start_time) <= ?'; dailyParams.push(filters.end_date); }
  if (filters.project_id) { dailySql += ' AND e.project_id = ?'; dailyParams.push(filters.project_id); }
  dailySql += ' GROUP BY date(e.start_time) ORDER BY date ASC';
  const daily = dbQuery(dailySql, dailyParams);

  return { rows, daily };
});

// Dialog
ipcMain.handle('dialog:openPath', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
  return result.canceled ? null : result.filePaths[0];
});

// ─── App Lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(async () => {
  await initSQLite(); // async because sql.js WASM init is a Promise
  createWindow();
  createTray();

  // Poll cursor position every 2 seconds for activity tracking
  setInterval(sampleActivity, 2000);

  // Resume screenshot schedule if there was an active entry (shouldn't be after restart)
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  // Stop any running entry
  const running = dbGet("SELECT id, start_time FROM time_entries WHERE end_time IS NULL");
  if (running) {
    const now = new Date().toISOString();
    const dur = Math.floor((Date.now() - new Date(running.start_time).getTime()) / 1000);
    dbRun('UPDATE time_entries SET end_time=?, duration=? WHERE id=?', [now, dur, running.id]);
  }
  if (db) { saveDb(); db.close(); } // flush to disk then free WASM memory
});
