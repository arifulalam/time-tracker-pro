# ⏱ TimeTracker Pro

A cross-platform, production-ready time tracking application with automatic screenshot capture, activity monitoring, project/task/subtask hierarchy, and detailed financial reporting.

---

## ✨ Features

### Time Tracking
- **Auto tracking** — Start/stop timer with one click; tracks elapsed time in real-time
- **Manual entries** — Add past time entries with start/end timestamps, flagged as `manual`
- **Entry types** — All entries are clearly labeled `⏱ AUTO` or `✎ MANUAL`
- **Recent entries** — Quick-restart any previous timer with one click
- **Notes** — Add notes to any time entry

### Project Hierarchy
```
Project  (hourly rate + currency)
  └── Task  (optional rate override)
        └── Subtask  (optional rate override)
```
- Rate inheritance: subtask → task → project
- Unlimited projects, tasks, subtasks
- Color-coded projects
- Archive (soft-delete) projects/tasks/subtasks

### Screenshot Capture
- **Automatic** — Captures screenshots at random intervals (default every ~10 min ±30%)
- **Manual** — Capture screenshot on demand at any time
- **Configurable interval** — 1–60 minutes via slider or preset buttons
- **Thumbnail generation** — 320px preview thumbnails saved separately
- **Activity score** — Each screenshot records the current activity percentage
- **Screenshot viewer** — Browse all screenshots per time entry with timestamps

### Activity Monitoring
- **Mouse movement tracking** — Polls cursor position every 2 seconds
- **Activity score** — 0–100% based on movement frequency in the current period
- **Per-entry rolling average** — 70/30 weighted rolling average across screenshots
- **Live display** — Real-time activity meter in the timer view and dashboard

### Reports
- **Date range** — Presets (Today, Week, Month, Last Month, Year) or custom range
- **Filter by** — Project, entry type (auto/manual)
- **Views** — Summary table, daily bar/line charts, hierarchical breakdown
- **Export** — CSV export with all columns
- **Financials** — Hours × hourly rate = amount per project/task/subtask

### Database
| Type | Use case |
|------|----------|
| **SQLite** (default) | Local single-user, zero config |
| **MySQL / MariaDB** | Team sharing, self-hosted |
| **MSSQL** | Enterprise / Azure SQL |
| **PostgreSQL** | Open-source enterprise |

- Switch database type in Settings
- Test connection button for external DBs
- All settings persisted to the current DB

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ (LTS recommended)
- **npm** or **yarn**
- For native modules: Python, Visual C++ (Windows), Xcode CLI (macOS), build-essential (Linux)

### Install & Run

```bash
# Clone / unzip the project
cd time-tracker-pro

# Install dependencies
npm install

# Rebuild native modules for Electron
npx electron-rebuild -f -w better-sqlite3

# Run in development mode
npm run dev
```

### Build for Distribution

```bash
# Build for current platform
npm run build

# Platform-specific builds
npm run build:win    # Windows installer + portable
npm run build:mac    # macOS DMG + ZIP
npm run build:linux  # AppImage + DEB + RPM
```

Output is in the `dist/` folder.

---

## 📱 Mobile Support (Android & iOS)

The UI is a React web app and can be deployed to mobile using **Capacitor**.

> ⚠ **Note:** Screenshot capture of other apps and global keyboard/mouse monitoring are **not possible** on iOS/Android due to OS security restrictions. The time tracking, projects, manual entries, and reporting features work fully on mobile.

### Set Up Mobile with Capacitor

```bash
# Install Capacitor
npm install @capacitor/core @capacitor/cli
npm install @capacitor/android @capacitor/ios

# Initialize
npx cap init "TimeTracker Pro" "com.timetrackerpro.app" --web-dir=dist-renderer

# Build the web app
npm run build:renderer

# Add platforms
npx cap add android
npx cap add ios

# Sync
npx cap sync

# Open in Android Studio / Xcode
npx cap open android
npx cap open ios
```

### Mobile Considerations
- The app auto-detects non-Electron environments and switches to a `localStorage`-based mock API
- For a production mobile app, replace `mockApi.js` with a REST API backend (Express/FastAPI) + SQLite/MySQL on a server, and use `fetch()` for all data operations
- Activity tracking on mobile can be replaced with touch event counting

---

## 🗂 Project Structure

```
time-tracker-pro/
├── main.js                    # Electron main process
│   ├── Database (SQLite)      # better-sqlite3
│   ├── IPC handlers           # All API endpoints
│   ├── Screenshot scheduler   # Random interval capture
│   └── Activity polling       # Cursor position sampling
│
├── preload.js                 # Secure Electron bridge (contextBridge)
│
├── src/
│   ├── index.jsx              # React entry point
│   ├── App.jsx                # Root component + view routing
│   ├── mockApi.js             # Browser/mobile fallback API
│   │
│   ├── components/
│   │   ├── Layout.jsx         # Sidebar + titlebar + nav
│   │   ├── Dashboard.jsx      # Overview stats + activity
│   │   ├── Timer.jsx          # Main tracking interface
│   │   ├── Projects.jsx       # Project/task/subtask CRUD
│   │   ├── TimeEntries.jsx    # Entry list + filter + edit
│   │   ├── Reports.jsx        # Charts + breakdown + export
│   │   └── Settings.jsx       # All configuration
│   │
│   └── styles/
│       └── index.css          # Global styles + design tokens
│
├── package.json
├── vite.config.js
├── tailwind.config.js
└── README.md
```

---

## 🗄 Database Schema

```sql
projects     id, name, description, hourly_rate, currency, color, is_archived
tasks        id, project_id, name, description, hourly_rate (nullable)
subtasks     id, task_id, name, description, hourly_rate (nullable)
time_entries id, project_id, task_id?, subtask_id?, start_time, end_time,
             duration (seconds), entry_type (auto|manual), notes,
             activity_score (0-100), hourly_rate (snapshot)
screenshots  id, time_entry_id, file_path, thumbnail_path, captured_at, activity_score
settings     key, value (key-value store)
```

**Rate Resolution Order:** `subtask.hourly_rate → task.hourly_rate → project.hourly_rate`

---

## ⚙ IPC API Reference

All communication between the renderer (React) and main process (Node.js/Electron) goes through `window.api`:

```javascript
// Projects
window.api.projects.getAll()
window.api.projects.create({ name, description, hourly_rate, currency, color })
window.api.projects.update({ id, ...fields })
window.api.projects.delete(id)

// Tasks
window.api.tasks.getByProject(projectId)
window.api.tasks.create({ project_id, name, description, hourly_rate })

// Subtasks
window.api.subtasks.getByTask(taskId)
window.api.subtasks.create({ task_id, name, description, hourly_rate })

// Time Entries
window.api.entries.start({ project_id, task_id?, subtask_id?, notes })
window.api.entries.stop(id)
window.api.entries.createManual({ project_id, task_id?, subtask_id?, start_time, end_time, notes })
window.api.entries.getAll({ project_id?, start_date?, end_date?, limit? })
window.api.entries.getActive()
window.api.entries.update({ id, project_id, task_id, subtask_id, notes })
window.api.entries.delete(id)

// Screenshots
window.api.screenshots.getByEntry(entryId)
window.api.screenshots.captureNow()
window.api.screenshots.open(filePath)

// Reports
window.api.reports.generate({ start_date, end_date, project_id?, entry_type? })

// Settings
window.api.settings.getAll()
window.api.settings.set(key, value)
window.api.settings.testDb({ type, host, port, name, user, password })
```

---

## 🛠 Native Dependencies

| Package | Purpose | Notes |
|---------|---------|-------|
| `better-sqlite3` | SQLite database | Requires native rebuild |
| `screenshot-desktop` | Cross-platform screenshots | Works on Win/Mac/Linux |
| `jimp` | Thumbnail generation | Pure JS, no native deps |
| `mysql2` | MySQL/MariaDB support | Optional, async driver |
| `mssql` | SQL Server support | Optional |

### Rebuilding Native Modules

If you get native module errors after installing or updating Electron:

```bash
npx electron-rebuild -f -w better-sqlite3
# or
./node_modules/.bin/electron-rebuild -f -w better-sqlite3
```

---

## 🖥 Platform Notes

### Windows
- Titlebar: Custom (frameless window with custom controls)
- Screenshots: `screenshot-desktop` uses GDI
- Tray: Native Windows system tray icon
- Build: NSIS installer + portable EXE

### macOS
- Titlebar: `hiddenInset` — native traffic lights preserved
- Screenshots: Requires Screen Recording permission (System Settings → Privacy)
- Tray: Menu bar icon
- Build: DMG + ZIP (code signing recommended for distribution)

### Linux
- Titlebar: Custom frameless
- Screenshots: Requires X11 or Wayland with appropriate permissions
- Tray: Depends on desktop environment (GNOME may need extension)
- Build: AppImage (portable), DEB, RPM

---

## 🔒 Security

- `contextIsolation: true` — Renderer cannot access Node.js APIs directly
- `nodeIntegration: false` — All Node calls go through the preload bridge
- `Content-Security-Policy` — Restricts script/style sources
- All database queries use prepared statements (SQL injection safe)
- Screenshots stored locally in user's app data directory

---

## 📊 Report Fields (CSV Export)

| Field | Description |
|-------|-------------|
| Project | Project name |
| Task | Task name (or blank) |
| Subtask | Subtask name (or blank) |
| Hours | Total hours (decimal) |
| Amount | Earnings (hours × rate) |
| Currency | Project currency |
| Hourly Rate | Rate at time of tracking |
| Entries | Number of time entries |
| Avg Activity | Average mouse activity % |

---

## 🧩 Extending

### Add a new database backend
1. Add a new driver in `main.js` under the `initMSSQL/initMySQL` pattern
2. Add it to the `Settings.jsx` selector
3. Create the schema tables on first connect

### Add keyboard tracking (Desktop)
Install `uiohook-napi` for global keyboard/mouse event hooks:
```bash
npm install uiohook-napi
npx electron-rebuild -f -w uiohook-napi
```
Then in `main.js`:
```javascript
const { uIOhook, UiohookKey } = require('uiohook-napi');
uIOhook.on('keydown', () => activityData.keyEvents++);
uIOhook.on('click', () => activityData.mouseEvents++);
uIOhook.start();
```

### Add Pomodoro timer
Add a `pomodoro_mode` setting and modify the timer logic to auto-stop at 25 minutes with a break prompt.

---

## 📝 License

MIT — free to use, modify, and distribute.
