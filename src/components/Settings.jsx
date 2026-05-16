import React, { useState, useEffect, useCallback } from 'react';
import { Save, TestTube, Database, Camera, Bell, Monitor, CheckCircle, XCircle, FolderOpen, RefreshCw } from 'lucide-react';

function Section({ title, icon: Icon, children }) {
  return (
    <div className="card" style={{ marginBottom: 16, overflow: 'hidden' }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid #1a1a1a', display: 'flex', alignItems: 'center', gap: 10 }}>
        <Icon size={15} color="#f97316" />
        <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: 14 }}>{title}</span>
      </div>
      <div style={{ padding: '20px' }}>{children}</div>
    </div>
  );
}

function Row({ label, hint, children }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
      <div style={{ flex: 1, paddingRight: 20 }}>
        <div style={{ fontSize: 13, color: '#e5e5e5', fontWeight: 500, marginBottom: 2 }}>{label}</div>
        {hint && <div style={{ fontSize: 11, color: '#525252' }}>{hint}</div>}
      </div>
      <div style={{ flexShrink: 0, minWidth: 200 }}>{children}</div>
    </div>
  );
}

function Toggle({ value, onChange }) {
  return (
    <div
      onClick={() => onChange(!value)}
      style={{
        width: 44, height: 24, borderRadius: 12,
        background: value ? '#f97316' : '#2a2a2a',
        cursor: 'pointer', position: 'relative', transition: 'background 0.2s',
      }}
    >
      <div style={{
        width: 18, height: 18, borderRadius: '50%', background: '#fff',
        position: 'absolute', top: 3, left: value ? 23 : 3,
        transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
      }} />
    </div>
  );
}

export default function Settings({ api, settings: initialSettings, onSettingsChange }) {
  const [settings, setSettings] = useState(initialSettings || {});
  const [saved, setSaved] = useState({});
  const [dbTest, setDbTest] = useState(null);
  const [testing, setTesting] = useState(false);
  const [screenshotDir, setScreenshotDir] = useState('');

  useEffect(() => {
    setSettings(initialSettings || {});
    if (api.screenshots?.getDir) {
      api.screenshots.getDir().then(dir => setScreenshotDir(dir || ''));
    }
  }, [initialSettings]);

  const get = (key, def = '') => settings[key] ?? def;

  const setSetting = useCallback(async (key, value) => {
    setSettings(s => ({ ...s, [key]: String(value) }));
    try {
      await api.settings.set(key, value);
      setSaved(s => ({ ...s, [key]: true }));
      setTimeout(() => setSaved(s => ({ ...s, [key]: false })), 1500);
      await onSettingsChange();
    } catch (e) { console.error(e); }
  }, [api, onSettingsChange]);

  const handleDbTest = async () => {
    setTesting(true);
    setDbTest(null);
    const cfg = {
      type: get('db_type', 'sqlite'),
      host: get('db_host', 'localhost'),
      port: get('db_port', '3306'),
      name: get('db_name', 'timetracker'),
      user: get('db_user'),
      password: get('db_password'),
      instance: get('db_mssql_instance'),
    };
    try {
      const result = await api.settings.testDb(cfg);
      setDbTest(result);
    } finally { setTesting(false); }
  };

  const intervalSec = parseInt(get('screenshot_interval', '600'));
  const intervalMin = Math.round(intervalSec / 60);

  const dbType = get('db_type', 'sqlite');
  const isExternal = dbType === 'mysql' || dbType === 'mssql' || dbType === 'postgres';

  const SavedBadge = ({ k }) => saved[k] ? (
    <span style={{ fontSize: 10, color: '#22c55e', marginLeft: 6 }}>✓ saved</span>
  ) : null;

  return (
    <div style={{ padding: 24, overflow: 'auto', height: '100%' }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 700, margin: 0 }}>Settings</h1>
        <p style={{ color: '#737373', fontSize: 13, margin: '4px 0 0' }}>Configure tracking, database, and application behavior</p>
      </div>

      {/* Screenshot Settings */}
      <Section title="Screenshot & Activity Monitoring" icon={Camera}>
        <Row
          label="Enable Screenshots"
          hint="Automatically capture screenshots at random intervals during tracking"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Toggle
              value={get('screenshot_enabled', 'true') === 'true'}
              onChange={v => setSetting('screenshot_enabled', v ? 'true' : 'false')}
            />
            <span style={{ fontSize: 12, color: '#737373' }}>{get('screenshot_enabled') === 'true' ? 'Enabled' : 'Disabled'}</span>
            <SavedBadge k="screenshot_enabled" />
          </div>
        </Row>

        <Row
          label="Screenshot Interval"
          hint={`Capture once every ~${intervalMin} minute${intervalMin !== 1 ? 's' : ''} (randomized ±30%)`}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <input
              type="range" min="60" max="3600" step="60"
              value={intervalSec}
              onChange={e => setSetting('screenshot_interval', e.target.value)}
              style={{ flex: 1, accentColor: '#f97316' }}
            />
            <div style={{ textAlign: 'right', minWidth: 70 }}>
              <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 14, color: '#f97316', fontWeight: 600 }}>{intervalMin}</span>
              <span style={{ fontSize: 11, color: '#737373' }}> min</span>
              <SavedBadge k="screenshot_interval" />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            {[5, 10, 15, 30].map(m => (
              <button key={m} className="btn btn-secondary btn-sm"
                style={{ fontSize: 10, padding: '3px 8px', background: intervalMin === m ? 'rgba(249,115,22,0.15)' : '', color: intervalMin === m ? '#f97316' : '' }}
                onClick={() => setSetting('screenshot_interval', m * 60)}>
                {m}m
              </button>
            ))}
          </div>
        </Row>

        <Row label="Screenshots Folder" hint="Where captured screenshots are stored">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input className="input" value={screenshotDir} readOnly style={{ fontSize: 11, color: '#737373', cursor: 'default' }} />
            <button className="btn btn-secondary btn-sm" onClick={() => api.screenshots.open(screenshotDir)}>
              <FolderOpen size={13} />
            </button>
          </div>
        </Row>
      </Section>

      {/* Database Settings */}
      <Section title="Database" icon={Database}>
        <Row label="Database Type" hint="SQLite works locally; MySQL/MSSQL for team sharing">
          <div style={{ display: 'flex', flex: 1 }}>
            <select
              className="input"
              value={dbType}
              onChange={e => setSetting('db_type', e.target.value)}
            >
              <option value="sqlite">SQLite (Local — Default)</option>
              <option value="mysql">MySQL / MariaDB</option>
              <option value="mssql">Microsoft SQL Server</option>
              <option value="postgres">PostgreSQL</option>
            </select>
            <SavedBadge k="db_type" />
          </div>
        </Row>

        {dbType === 'sqlite' && (
          <div style={{ padding: '12px 16px', background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.15)', borderRadius: 6, fontSize: 12, color: '#737373' }}>
            <span style={{ color: '#22c55e', fontWeight: 600 }}>✓ SQLite</span> — data stored locally at:
            <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11, color: '#a3a3a3', marginTop: 4, wordBreak: 'break-all' }}>
              {'{AppData}/timetracker.db'}
            </div>
          </div>
        )}

        {isExternal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ padding: '10px 14px', background: 'rgba(249,115,22,0.06)', border: '1px solid rgba(249,115,22,0.15)', borderRadius: 6, fontSize: 12, color: '#f97316' }}>
              ⚠ Restart the app after changing database settings
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12 }}>
              <div>
                <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 4 }}>Host</label>
                <input className="input" value={get('db_host', 'localhost')} onChange={e => setSetting('db_host', e.target.value)} placeholder="localhost" />
              </div>
              <div style={{ width: 90 }}>
                <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 4 }}>Port</label>
                <input className="input" value={get('db_port', dbType === 'mssql' ? '1433' : '3306')} onChange={e => setSetting('db_port', e.target.value)} placeholder={dbType === 'mssql' ? '1433' : '3306'} />
              </div>
            </div>
            <div>
              <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 4 }}>Database Name</label>
              <input className="input" value={get('db_name', 'timetracker')} onChange={e => setSetting('db_name', e.target.value)} placeholder="timetracker" />
            </div>
            {dbType === 'mssql' && (
              <div>
                <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 4 }}>Instance Name (optional)</label>
                <input className="input" value={get('db_mssql_instance')} onChange={e => setSetting('db_mssql_instance', e.target.value)} placeholder="SQLEXPRESS" />
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 4 }}>Username</label>
                <input className="input" value={get('db_user')} onChange={e => setSetting('db_user', e.target.value)} placeholder="root" />
              </div>
              <div>
                <label style={{ fontSize: 11, color: '#737373', display: 'block', marginBottom: 4 }}>Password</label>
                <input className="input" type="password" value={get('db_password')} onChange={e => setSetting('db_password', e.target.value)} placeholder="••••••••" />
              </div>
            </div>

            {/* Test Connection */}
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 4 }}>
              <button className="btn btn-secondary" onClick={handleDbTest} disabled={testing}>
                {testing ? <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <TestTube size={14} />}
                Test Connection
              </button>
              {dbTest && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  {dbTest.success
                    ? <><CheckCircle size={14} color="#22c55e" /><span style={{ color: '#22c55e' }}>{dbTest.message}</span></>
                    : <><XCircle size={14} color="#ef4444" /><span style={{ color: '#ef4444' }}>{dbTest.message}</span></>
                  }
                </div>
              )}
            </div>
          </div>
        )}
      </Section>

      {/* App Behavior */}
      <Section title="Application" icon={Monitor}>
        <Row label="Minimize to System Tray" hint="Keep the app running in the background when closed">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Toggle
              value={get('minimize_to_tray', 'true') === 'true'}
              onChange={v => setSetting('minimize_to_tray', v ? 'true' : 'false')}
            />
            <SavedBadge k="minimize_to_tray" />
          </div>
        </Row>

        <Row label="Default Currency" hint="Used for new projects when no currency is specified">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <select className="input" value={get('currency', 'USD')} onChange={e => setSetting('currency', e.target.value)}>
              {['USD','EUR','GBP','BDT','INR','CAD','AUD','JPY','CNY','SGD','CHF','AED','SAR','MYR','THB'].map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <SavedBadge k="currency" />
          </div>
        </Row>
      </Section>

      {/* About */}
      <div className="card" style={{ padding: '20px', background: 'transparent', border: '1px solid #1a1a1a' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
              <span style={{ color: '#f97316' }}>TimeTracker</span> Pro
            </div>
            <div style={{ fontSize: 12, color: '#525252' }}>Version 1.0.0 · Cross-platform time tracker</div>
            <div style={{ fontSize: 11, color: '#404040', marginTop: 6 }}>
              Platforms: Windows · macOS · Linux · Android · iOS (via Capacitor)
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: '#404040' }}>Built with</div>
            <div style={{ fontSize: 11, color: '#525252', marginTop: 3 }}>Electron · React · SQLite</div>
          </div>
        </div>
      </div>
    </div>
  );
}
