import React, { useState, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from 'recharts';
import { Download, RefreshCw, TrendingUp, Clock, DollarSign, BarChart3 } from 'lucide-react';

function formatTime(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatCurrency(amount, currency = 'USD') {
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount); }
  catch { return `$${amount.toFixed(2)}`; }
}

function getPresets() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const today = fmt(now);
  const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
  const yearStart = new Date(now.getFullYear(), 0, 1);
  return [
    { label: 'Today', start: today, end: today },
    { label: 'This Week', start: fmt(weekStart), end: today },
    { label: 'This Month', start: fmt(monthStart), end: today },
    { label: 'Last Month', start: fmt(lastMonthStart), end: fmt(lastMonthEnd) },
    { label: 'This Year', start: fmt(yearStart), end: today },
  ];
}

const CHART_COLORS = ['#f97316', '#3b82f6', '#22c55e', '#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b', '#ef4444'];

function StatCard({ label, value, sub, icon: Icon, color }) {
  return (
    <div className="card" style={{ padding: '18px 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <span style={{ fontSize: 11, color: '#525252', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
        <div style={{ width: 30, height: 30, borderRadius: 7, background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={15} color={color} />
        </div>
      </div>
      <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 26, fontWeight: 700, color: '#e5e5e5', lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#525252', marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function exportCSV(rows, filename) {
  const headers = ['Project', 'Task', 'Subtask', 'Hours', 'Amount', 'Currency', 'Hourly Rate', 'Entries', 'Avg Activity'];
  const csvRows = [headers.join(',')];
  rows.forEach(r => {
    csvRows.push([
      `"${r.project_name || ''}"`,
      `"${r.task_name || ''}"`,
      `"${r.subtask_name || ''}"`,
      ((r.total_seconds || 0) / 3600).toFixed(2),
      (r.amount || 0).toFixed(2),
      r.currency || 'USD',
      (r.hourly_rate || 0).toFixed(2),
      r.entry_count || 0,
      `${Math.round(r.avg_activity || 0)}%`,
    ].join(','));
  });
  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  a.click(); URL.revokeObjectURL(url);
}

export default function Reports({ api, projects, settings }) {
  const presets = getPresets();
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 7)}-01`;

  const [filters, setFilters] = useState({ start_date: monthStart, end_date: today, project_id: '', entry_type: '' });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('summary'); // summary | daily | breakdown
  const set = (k, v) => setFilters(f => ({ ...f, [k]: v }));

  const generate = useCallback(async () => {
    setLoading(true);
    try {
      const f = { ...filters };
      if (f.project_id) f.project_id = parseInt(f.project_id);
      const data = await api.reports.generate(f);
      setReport(data);
    } finally { setLoading(false); }
  }, [filters]);

  // Aggregate data for charts
  const projectTotals = report ? (() => {
    const map = {};
    report.rows.forEach(r => {
      if (!map[r.project_name]) map[r.project_name] = { name: r.project_name, seconds: 0, amount: 0, color: r.project_color };
      map[r.project_name].seconds += r.total_seconds || 0;
      map[r.project_name].amount += r.amount || 0;
    });
    return Object.values(map).sort((a, b) => b.seconds - a.seconds);
  })() : [];

  const totalSeconds = report?.rows.reduce((a, r) => a + (r.total_seconds || 0), 0) || 0;
  const totalAmount = report?.rows.reduce((a, r) => a + (r.amount || 0), 0) || 0;
  const totalEntries = report?.rows.reduce((a, r) => a + (r.entry_count || 0), 0) || 0;
  const avgActivity = report?.rows.length ? Math.round(report.rows.reduce((a, r) => a + (r.avg_activity || 0), 0) / report.rows.length) : 0;

  // Build breakdown rows — project > task > subtask
  const buildBreakdown = () => {
    if (!report) return [];
    const projects = {};
    report.rows.forEach(r => {
      const pk = r.project_id;
      if (!projects[pk]) projects[pk] = { ...r, tasks: {} };
      if (r.task_id) {
        const tk = r.task_id;
        if (!projects[pk].tasks[tk]) projects[pk].tasks[tk] = { ...r, subtasks: [] };
        if (r.subtask_id) projects[pk].tasks[tk].subtasks.push(r);
      }
    });
    return Object.values(projects);
  };

  const pieData = projectTotals.map((p, i) => ({
    name: p.name,
    value: Math.round(p.seconds / 3600 * 100) / 100,
    color: p.color || CHART_COLORS[i % CHART_COLORS.length],
  }));

  const dailyChartData = (report?.daily || []).map(d => ({
    date: d.date.slice(5),
    hours: Math.round(d.total_seconds / 3600 * 10) / 10,
    amount: Math.round((d.amount || 0) * 100) / 100,
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{ padding: '20px 24px 0', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: 22, fontWeight: 700, margin: 0 }}>Reports</h1>
            <p style={{ color: '#737373', fontSize: 13, margin: '4px 0 0' }}>Analyze time and earnings by project, task, and subtask</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {report && (
              <button className="btn btn-secondary" onClick={() => exportCSV(report.rows, `report_${filters.start_date}_${filters.end_date}.csv`)}>
                <Download size={14} /> Export CSV
              </button>
            )}
            <button className="btn btn-primary" onClick={generate} disabled={loading}>
              {loading ? <span style={{ fontFamily: 'IBM Plex Mono, monospace' }}>...</span> : <><RefreshCw size={14} /> Generate</>}
            </button>
          </div>
        </div>

        {/* Filter row */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 4 }}>
            {presets.map(p => (
              <button
                key={p.label}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: 11, padding: '4px 10px', background: filters.start_date === p.start && filters.end_date === p.end ? 'rgba(249,115,22,0.15)' : '', borderColor: filters.start_date === p.start && filters.end_date === p.end ? '#f97316' : '', color: filters.start_date === p.start && filters.end_date === p.end ? '#f97316' : '' }}
                onClick={() => setFilters(f => ({ ...f, start_date: p.start, end_date: p.end }))}
              >
                {p.label}
              </button>
            ))}
          </div>
          <input className="input" type="date" style={{ width: 140 }} value={filters.start_date} onChange={e => set('start_date', e.target.value)} />
          <span style={{ color: '#525252' }}>→</span>
          <input className="input" type="date" style={{ width: 140 }} value={filters.end_date} onChange={e => set('end_date', e.target.value)} />
          <select className="input" style={{ width: 150 }} value={filters.project_id} onChange={e => set('project_id', e.target.value)}>
            <option value="">All Projects</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="input" style={{ width: 130 }} value={filters.entry_type} onChange={e => set('entry_type', e.target.value)}>
            <option value="">All Types</option>
            <option value="auto">Auto</option>
            <option value="manual">Manual</option>
          </select>
        </div>

        {/* View tabs */}
        {report && (
          <div style={{ display: 'flex', gap: 2, borderBottom: '1px solid #1a1a1a', marginBottom: 0 }}>
            {[['summary', 'Summary'], ['daily', 'Daily Chart'], ['breakdown', 'Breakdown']].map(([v, l]) => (
              <button key={v} onClick={() => setViewMode(v)} style={{
                padding: '8px 16px', background: 'transparent', border: 'none', cursor: 'pointer',
                color: viewMode === v ? '#f97316' : '#737373', fontSize: 13, fontWeight: 500,
                borderBottom: viewMode === v ? '2px solid #f97316' : '2px solid transparent',
                marginBottom: -1,
              }}>{l}</button>
            ))}
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: 'auto', padding: '20px 24px 24px' }}>
        {!report ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: '#525252' }}>
            <BarChart3 size={48} color="#2a2a2a" style={{ marginBottom: 16 }} />
            <div style={{ fontSize: 16, marginBottom: 8, color: '#737373' }}>No report generated</div>
            <div style={{ fontSize: 13, marginBottom: 20 }}>Select a date range and click Generate</div>
            <button className="btn btn-primary" onClick={generate}>Generate Report</button>
          </div>
        ) : (
          <>
            {/* Summary View */}
            {viewMode === 'summary' && (
              <div>
                {/* Stat Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
                  <StatCard label="Total Hours" value={formatTime(totalSeconds)} icon={Clock} color="#f97316" sub={`${(totalSeconds / 3600).toFixed(1)} hours`} />
                  <StatCard label="Total Earnings" value={formatCurrency(totalAmount)} icon={DollarSign} color="#22c55e" sub={`${totalEntries} entries`} />
                  <StatCard label="Avg Activity" value={`${avgActivity}%`} icon={TrendingUp} color="#3b82f6" sub="mouse + keyboard" />
                  <StatCard label="Projects" value={projectTotals.length} icon={BarChart3} color="#8b5cf6" sub="worked on" />
                </div>

                {/* Charts */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
                  {/* Bar chart */}
                  <div className="card" style={{ padding: '20px' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>Hours by Project</div>
                    {projectTotals.length > 0 ? (
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={projectTotals.map(p => ({ name: p.name.length > 12 ? p.name.slice(0, 12) + '…' : p.name, hours: Math.round(p.seconds / 3600 * 10) / 10, color: p.color }))}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" />
                          <XAxis dataKey="name" tick={{ fill: '#525252', fontSize: 11 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fill: '#525252', fontSize: 11 }} axisLine={false} tickLine={false} unit="h" />
                          <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 6, color: '#e5e5e5', fontSize: 12 }} />
                          <Bar dataKey="hours" radius={[3, 3, 0, 0]}>
                            {projectTotals.map((p, i) => <Cell key={i} fill={p.color || CHART_COLORS[i % CHART_COLORS.length]} />)}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    ) : <div style={{ textAlign: 'center', color: '#525252', padding: '40px 0', fontSize: 12 }}>No data</div>}
                  </div>

                  {/* Pie chart */}
                  <div className="card" style={{ padding: '20px' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>Time Distribution</div>
                    {pieData.length > 0 ? (
                      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                        <ResponsiveContainer width="60%" height={200}>
                          <PieChart>
                            <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
                              {pieData.map((p, i) => <Cell key={i} fill={p.color} />)}
                            </Pie>
                            <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 6, color: '#e5e5e5', fontSize: 12 }} formatter={v => [`${v}h`]} />
                          </PieChart>
                        </ResponsiveContainer>
                        <div style={{ flex: 1 }}>
                          {pieData.map((p, i) => (
                            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                              <div style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
                              <span style={{ fontSize: 11, color: '#a3a3a3', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                              <span style={{ fontSize: 11, color: '#737373', fontFamily: 'IBM Plex Mono, monospace', flexShrink: 0 }}>{p.value}h</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : <div style={{ textAlign: 'center', color: '#525252', padding: '40px 0', fontSize: 12 }}>No data</div>}
                  </div>
                </div>

                {/* Project Summary Table */}
                <div className="card" style={{ overflow: 'hidden' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Project</th>
                        <th>Task</th>
                        <th>Subtask</th>
                        <th>Type</th>
                        <th style={{ textAlign: 'right' }}>Hours</th>
                        <th style={{ textAlign: 'right' }}>Rate</th>
                        <th style={{ textAlign: 'right' }}>Amount</th>
                        <th style={{ textAlign: 'right' }}>Activity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((r, i) => (
                        <tr key={i}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                              <div style={{ width: 8, height: 8, borderRadius: '50%', background: r.project_color || '#f97316', flexShrink: 0 }} />
                              <span style={{ fontWeight: 500 }}>{r.project_name}</span>
                            </div>
                          </td>
                          <td style={{ color: '#a3a3a3' }}>{r.task_name || '—'}</td>
                          <td style={{ color: '#737373' }}>{r.subtask_name || '—'}</td>
                          <td>
                            <span className="badge" style={{
                              background: r.entry_type === 'manual' ? 'rgba(139,92,246,0.12)' : 'rgba(249,115,22,0.1)',
                              color: r.entry_type === 'manual' ? '#8b5cf6' : '#f97316', fontSize: 9,
                            }}>
                              {r.entry_type === 'manual' ? '✎ manual' : '⏱ auto'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 }}>
                            {((r.total_seconds || 0) / 3600).toFixed(2)}h
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12, color: '#737373' }}>
                            {r.hourly_rate > 0 ? `${r.hourly_rate}/${r.currency || 'USD'}` : '—'}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12, color: r.amount > 0 ? '#22c55e' : '#525252', fontWeight: 600 }}>
                            {r.amount > 0 ? formatCurrency(r.amount, r.currency) : '—'}
                          </td>
                          <td style={{ textAlign: 'right', fontSize: 12, color: (r.avg_activity || 0) > 50 ? '#22c55e' : '#737373' }}>
                            {r.avg_activity > 0 ? `${Math.round(r.avg_activity)}%` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ borderTop: '2px solid #2a2a2a' }}>
                        <td colSpan={4} style={{ padding: '10px 12px', fontWeight: 600, color: '#737373', fontSize: 12 }}>TOTAL</td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'IBM Plex Mono, monospace', fontWeight: 600 }}>
                          {(totalSeconds / 3600).toFixed(2)}h
                        </td>
                        <td />
                        <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'IBM Plex Mono, monospace', fontWeight: 700, color: '#22c55e', fontSize: 14 }}>
                          {formatCurrency(totalAmount)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* Daily Chart View */}
            {viewMode === 'daily' && (
              <div>
                <div className="card" style={{ padding: 20, marginBottom: 16 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>Daily Hours</div>
                  {dailyChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={dailyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" />
                        <XAxis dataKey="date" tick={{ fill: '#525252', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#525252', fontSize: 11 }} axisLine={false} tickLine={false} unit="h" />
                        <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 6, color: '#e5e5e5', fontSize: 12 }} />
                        <Bar dataKey="hours" fill="#f97316" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <div style={{ textAlign: 'center', color: '#525252', padding: '60px 0' }}>No daily data</div>}
                </div>

                <div className="card" style={{ padding: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#737373', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 16 }}>Daily Earnings</div>
                  {dailyChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={dailyChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" />
                        <XAxis dataKey="date" tick={{ fill: '#525252', fontSize: 11 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: '#525252', fontSize: 11 }} axisLine={false} tickLine={false} unit="$" />
                        <Tooltip contentStyle={{ background: '#1a1a1a', border: '1px solid #2a2a2a', borderRadius: 6, color: '#e5e5e5', fontSize: 12 }} />
                        <Line type="monotone" dataKey="amount" stroke="#22c55e" strokeWidth={2} dot={{ fill: '#22c55e', r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : <div style={{ textAlign: 'center', color: '#525252', padding: '40px 0' }}>No earnings data</div>}
                </div>
              </div>
            )}

            {/* Breakdown View */}
            {viewMode === 'breakdown' && (
              <div>
                {buildBreakdown().map((proj, i) => (
                  <div key={proj.project_id} className="card" style={{ marginBottom: 12, overflow: 'hidden' }}>
                    {/* Project header */}
                    <div style={{ padding: '14px 16px', background: '#141414', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid #1a1a1a' }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: proj.project_color || CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: 14, flex: 1 }}>{proj.project_name}</span>
                      <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 12, color: '#a3a3a3' }}>
                        {formatTime(Object.values(proj.tasks || {}).reduce((a, t) => a + (t.total_seconds || 0), proj.task_id ? 0 : proj.total_seconds))}
                      </span>
                      {proj.amount > 0 && (
                        <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 13, color: '#22c55e', fontWeight: 600 }}>
                          {formatCurrency(Object.values(proj.tasks || {}).reduce((a, t) => a + (t.amount || 0), proj.task_id ? 0 : proj.amount), proj.currency)}
                        </span>
                      )}
                    </div>

                    {/* Tasks */}
                    {Object.values(proj.tasks || {}).map(task => (
                      <div key={task.task_id}>
                        <div style={{ padding: '10px 16px 10px 32px', display: 'flex', alignItems: 'center', gap: 10, background: '#111', borderBottom: '1px solid #1a1a1a' }}>
                          <span style={{ flex: 1, fontSize: 13, color: '#a3a3a3' }}>↳ {task.task_name}</span>
                          <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 12, color: '#737373' }}>{formatTime(task.total_seconds)}</span>
                          {task.amount > 0 && <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 12, color: '#525252' }}>{formatCurrency(task.amount, task.currency)}</span>}
                        </div>
                        {(task.subtasks || []).map(sub => (
                          <div key={sub.subtask_id} style={{ padding: '8px 16px 8px 52px', display: 'flex', alignItems: 'center', gap: 10, background: '#0d0d0d', borderBottom: '1px solid #0a0a0a' }}>
                            <span style={{ flex: 1, fontSize: 12, color: '#525252' }}>· {sub.subtask_name}</span>
                            <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11, color: '#525252' }}>{formatTime(sub.total_seconds)}</span>
                            {sub.amount > 0 && <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 11, color: '#404040' }}>{formatCurrency(sub.amount, sub.currency)}</span>}
                          </div>
                        ))}
                      </div>
                    ))}

                    {Object.keys(proj.tasks || {}).length === 0 && (
                      <div style={{ padding: '10px 32px', fontSize: 12, color: '#404040' }}>
                        No tasks — directly tracked to project
                      </div>
                    )}
                  </div>
                ))}

                {report.rows.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '60px', color: '#525252', fontSize: 13 }}>No data in this period</div>
                )}

                {/* Grand Total */}
                {report.rows.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 0', gap: 24, borderTop: '1px solid #2a2a2a', marginTop: 8 }}>
                    <span style={{ fontSize: 13, color: '#737373' }}>Grand Total</span>
                    <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 15, color: '#e5e5e5', fontWeight: 600 }}>{formatTime(totalSeconds)}</span>
                    {totalAmount > 0 && <span style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: 16, color: '#22c55e', fontWeight: 700 }}>{formatCurrency(totalAmount)}</span>}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
