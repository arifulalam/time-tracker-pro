import React, { useState, useEffect, useCallback } from 'react';
import {
  Camera, Database, Monitor, Sun, Moon, Laptop2,
  CheckCircle, XCircle, FolderOpen, RefreshCw, TestTube,
  Info, Mail, Phone, Zap,
} from 'lucide-react';
import { LogoFull } from './Logo';

/* ─── Sub-components ─────────────────────────────────────────── */
function SectionCard({ title, icon: Icon, children }) {
  return (
    <div className="section-card">
      <div className="section-header">
        <Icon size={14} color="var(--accent)" />
        <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: 13 }}>{title}</span>
      </div>
      <div>{children}</div>
    </div>
  );
}

function SettingRow({ label, hint, control }) {
  return (
    <div className="setting-row">
      <div style={{ flex: 1, minWidth: 0, paddingRight: 16 }}>
        <div className="setting-label">{label}</div>
        {hint && <div className="setting-hint">{hint}</div>}
      </div>
      <div style={{ flexShrink: 0, minWidth: 200 }}>{control}</div>
    </div>
  );
}

function Toggle({ value, onChange }) {
  return (
    <div className={`toggle ${value ? 'on' : ''}`} onClick={() => onChange(!value)} />
  );
}

function SavedBadge({ show }) {
  if (!show) return null;
  return (
    <span style={{ fontSize: 10, color: 'var(--green)', marginLeft: 8, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <CheckCircle size={10} /> saved
    </span>
  );
}

/* ─── Theme Picker ───────────────────────────────────────────── */
function ThemePicker({ value, onChange }) {
  const options = [
    { id: 'dark',   label: 'Dark',   icon: Moon   },
    { id: 'light',  label: 'Light',  icon: Sun    },
    { id: 'system', label: 'System', icon: Laptop2 },
  ];
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      {options.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
            padding: '10px 14px', borderRadius: 8, cursor: 'pointer',
            background: value === id ? 'var(--accent-dim)' : 'var(--surface2)',
            border: `1px solid ${value === id ? 'var(--accent)' : 'var(--border)'}`,
            color: value === id ? 'var(--accent)' : 'var(--text-dim)',
            transition: 'all 0.15s', fontSize: 11, fontWeight: 500, minWidth: 62,
          }}
        >
          <Icon size={18} />
          {label}
        </button>
      ))}
    </div>
  );
}

/* ─── Main component ─────────────────────────────────────────── */
export default function Settings({ api, settings: initialSettings, theme, onThemeChange, onSettingsChange }) {
  const [settings, setSettings] = useState(initialSettings || {});
  const [saved,    setSaved]    = useState({});
  const [dbTest,   setDbTest]   = useState(null);
  const [testing,  setTesting]  = useState(false);
  const [screenshotDir, setScreenshotDir] = useState('');

  useEffect(() => {
    setSettings(initialSettings || {});
    api.screenshots?.getDir?.().then(d => setScreenshotDir(d || '')).catch(() => {});
  }, [initialSettings]);

  const get = (key, def = '') => settings[key] ?? def;

  const saveSetting = useCallback(async (key, value) => {
    setSettings(s => ({ ...s, [key]: String(value) }));
    try {
      await api.settings.set(key, value);
      setSaved(s => ({ ...s, [key]: true }));
      setTimeout(() => setSaved(s => ({ ...s, [key]: false })), 1800);
      await onSettingsChange();
    } catch (e) { console.error(e); }
  }, [api, onSettingsChange]);

  const handleDbTest = async () => {
    setTesting(true); setDbTest(null);
    const r = await api.settings.testDb({
      type: get('db_type', 'sqlite'), host: get('db_host', 'localhost'),
      port: get('db_port', '3306'),  name: get('db_name', 'timetracker'),
      user: get('db_user'), password: get('db_password'), instance: get('db_mssql_instance'),
    });
    setDbTest(r); setTesting(false);
  };

  const intervalSec = parseInt(get('screenshot_interval', '600'));
  const intervalMin = Math.round(intervalSec / 60);
  const dbType      = get('db_type', 'sqlite');
  const isExternal  = ['mysql', 'mssql', 'postgres'].includes(dbType);

  return (
    <div className="page-root">
      <div className="page-header">
        <div>
          <div className="page-title">Settings</div>
          <div className="page-sub">Configure tracking, appearance, and database</div>
        </div>
      </div>

      <div className="page-body">

        {/* ── Appearance ──────────────────────────────────────── */}
        <SectionCard title="Appearance" icon={Monitor}>
          <div className="setting-row">
            <div style={{ flex: 1, paddingRight: 16 }}>
              <div className="setting-label">Theme</div>
              <div className="setting-hint">Choose dark, light, or follow your OS setting</div>
            </div>
            <ThemePicker value={theme} onChange={onThemeChange} />
          </div>
          <SettingRow
            label="Default Currency"
            hint="Used for new projects"
            control={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <select className="input" value={get('currency', 'USD')} onChange={e => saveSetting('currency', e.target.value)}>
                  {['USD','EUR','GBP','BDT','INR','CAD','AUD','JPY','CNY','SGD','CHF','AED','SAR','MYR','THB'].map(c => <option key={c}>{c}</option>)}
                </select>
                <SavedBadge show={saved.currency} />
              </div>
            }
          />
        </SectionCard>

        {/* ── Screenshot & Activity ───────────────────────────── */}
        <SectionCard title="Screenshot & Activity Monitoring" icon={Camera}>
          <SettingRow
            label="Enable Screenshots"
            hint="Auto-capture the active screen during tracking"
            control={
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Toggle value={get('screenshot_enabled', 'true') === 'true'} onChange={v => saveSetting('screenshot_enabled', v)} />
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {get('screenshot_enabled') === 'true' ? 'Enabled' : 'Disabled'}
                </span>
                <SavedBadge show={saved.screenshot_enabled} />
              </div>
            }
          />

          <div className="setting-row">
            <div style={{ flex: 1, paddingRight: 16 }}>
              <div className="setting-label">Screenshot Interval</div>
              <div className="setting-hint">Captures at a random time within each window (±30%)</div>
            </div>
            <div style={{ minWidth: 200 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <input type="range" min="60" max="3600" step="60" value={intervalSec}
                  onChange={e => saveSetting('screenshot_interval', e.target.value)}
                  style={{ flex: 1, accentColor: 'var(--accent)' }} />
                <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 14, color: 'var(--accent)', fontWeight: 600, minWidth: 40, textAlign: 'right' }}>
                  {intervalMin}m
                </span>
                <SavedBadge show={saved.screenshot_interval} />
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[5, 10, 15, 30].map(m => (
                  <button key={m} className="btn btn-secondary btn-sm"
                    style={{ fontSize: 11, background: intervalMin === m ? 'var(--accent-dim)' : '', borderColor: intervalMin === m ? 'var(--accent)' : '', color: intervalMin === m ? 'var(--accent)' : '' }}
                    onClick={() => saveSetting('screenshot_interval', m * 60)}>
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          <SettingRow
            label="Screenshots Folder"
            hint="Where captures are saved"
            control={
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="input" value={screenshotDir || 'Default app data folder'} readOnly
                  style={{ fontSize: 11, color: 'var(--muted)', cursor: 'default' }} />
                {screenshotDir && (
                  <button className="btn btn-secondary btn-icon btn-sm"
                    onClick={() => api.screenshots.open(screenshotDir)}>
                    <FolderOpen size={13} />
                  </button>
                )}
              </div>
            }
          />
        </SectionCard>

        {/* ── App Behavior ────────────────────────────────────── */}
        <SectionCard title="Application Behavior" icon={Monitor}>
          <SettingRow
            label="Minimize to System Tray"
            hint="Keep tracking in background when window is closed"
            control={
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Toggle value={get('minimize_to_tray', 'true') === 'true'} onChange={v => saveSetting('minimize_to_tray', v)} />
                <SavedBadge show={saved.minimize_to_tray} />
              </div>
            }
          />
        </SectionCard>

        {/* ── Database ────────────────────────────────────────── */}
        <SectionCard title="Database" icon={Database}>
          <SettingRow
            label="Database Type"
            hint="SQLite is local & zero-config. MySQL/MSSQL for team use."
            control={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <select className="input" value={dbType} onChange={e => saveSetting('db_type', e.target.value)}>
                  <option value="sqlite">SQLite (Local — Default)</option>
                  <option value="mysql">MySQL / MariaDB</option>
                  <option value="mssql">SQL Server (MSSQL)</option>
                  <option value="postgres">PostgreSQL</option>
                </select>
                <SavedBadge show={saved.db_type} />
              </div>
            }
          />

          {dbType === 'sqlite' && (
            <div style={{ margin: '0 18px 14px', padding: '10px 14px', background: 'var(--green-dim)', border: '1px solid rgba(34,197,94,0.18)', borderRadius: 6, fontSize: 12 }}>
              <span style={{ color: 'var(--green)', fontWeight: 600 }}>✓ Using SQLite</span>
              <span style={{ color: 'var(--muted)', marginLeft: 6 }}>— data stored locally in your app data folder</span>
            </div>
          )}

          {isExternal && (
            <div style={{ padding: '0 18px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ padding: '9px 13px', background: 'var(--accent-dim)', border: '1px solid rgba(249,115,22,0.2)', borderRadius: 6, fontSize: 12, color: 'var(--accent)' }}>
                ⚠ Restart the app after changing database settings
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Host</label>
                  <input className="input" value={get('db_host', 'localhost')} onChange={e => saveSetting('db_host', e.target.value)} placeholder="localhost" />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Port</label>
                  <input className="input" value={get('db_port', dbType === 'mssql' ? '1433' : dbType === 'postgres' ? '5432' : '3306')} onChange={e => saveSetting('db_port', e.target.value)} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Database Name</label>
                <input className="input" value={get('db_name', 'timetracker')} onChange={e => saveSetting('db_name', e.target.value)} placeholder="timetracker" />
              </div>
              {dbType === 'mssql' && (
                <div>
                  <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Instance Name (optional)</label>
                  <input className="input" value={get('db_mssql_instance')} onChange={e => saveSetting('db_mssql_instance', e.target.value)} placeholder="SQLEXPRESS" />
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Username</label>
                  <input className="input" value={get('db_user')} onChange={e => saveSetting('db_user', e.target.value)} placeholder="root" />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginBottom: 4 }}>Password</label>
                  <input className="input" type="password" value={get('db_password')} onChange={e => saveSetting('db_password', e.target.value)} placeholder="••••••••" />
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <button className="btn btn-secondary" onClick={handleDbTest} disabled={testing}>
                  {testing ? <RefreshCw size={14} className="spin" /> : <TestTube size={14} />}
                  Test Connection
                </button>
                {dbTest && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    {dbTest.success
                      ? <><CheckCircle size={14} color="var(--green)" /><span style={{ color: 'var(--green)' }}>{dbTest.message}</span></>
                      : <><XCircle size={14} color="var(--red)" /><span style={{ color: 'var(--red)' }}>{dbTest.message}</span></>
                    }
                  </div>
                )}
              </div>
            </div>
          )}
        </SectionCard>

        {/* ── About ──────────────────────────────────────────── */}
        <div className="section-card" style={{ overflow: 'hidden' }}>
          <div className="section-header">
            <Info size={14} color="var(--accent)" />
            <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: 13 }}>About</span>
          </div>
          <div style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, textAlign: 'center' }}>

            {/* Logo */}
            <LogoFull size={26} />

            {/* Version badge */}
            <div style={{
              padding: '4px 16px', borderRadius: 20,
              background: 'var(--accent-dim)', border: '1px solid var(--accent)',
              fontSize: 12, fontWeight: 600, color: 'var(--accent)',
              fontFamily: 'IBM Plex Mono, monospace',
            }}>
              v1.0.0
            </div>

            {/* Divider */}
            <div style={{ width: '100%', maxWidth: 340, borderTop: '1px solid var(--border)' }} />

            {/* Developer */}
            <div>
              <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
                Developed By
              </div>
              <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 800, color: 'var(--text)', marginBottom: 4 }}>
                Ariful Alam
              </div>
              <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 500, marginBottom: 14 }}>
                Prompt Engineer
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
                <a href="mailto:ariful-alam@hotmail.com"
                  style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-dim)', fontSize: 13, textDecoration: 'none' }}
                  onMouseEnter={e => e.currentTarget.style.color = 'var(--accent)'}
                  onMouseLeave={e => e.currentTarget.style.color = 'var(--text-dim)'}
                >
                  <Mail size={14} /> ariful-alam@hotmail.com
                </a>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-dim)', fontSize: 13 }}>
                  <Phone size={14} /> +880 1819 532885
                </div>
              </div>
            </div>

            {/* Divider */}
            <div style={{ width: '100%', maxWidth: 340, borderTop: '1px solid var(--border)' }} />

            {/* Powered By */}
            <div>
              <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
                Powered By
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 7,
                  padding: '8px 16px', borderRadius: 8,
                  background: 'var(--surface2)', border: '1px solid var(--border)',
                  fontSize: 13, fontWeight: 600, color: 'var(--text)',
                }}>
                  <Zap size={14} color="var(--accent)" />
                  Sonnet 4.6, Claude
                </div>
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 10 }}>
                Built with Electron · React · sql.js
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted2)', marginTop: 4 }}>
                Windows · macOS · Linux · Android · iOS
              </div>
            </div>

            <div style={{ fontSize: 10, color: 'var(--muted2)', paddingTop: 4 }}>
              © 2025 Ariful Alam. All rights reserved.
            </div>
          </div>
        </div>

      </div>{/* end page-body */}
    </div>
  );
}
