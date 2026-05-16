import React, { useState, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line,
} from 'recharts';
import { Download, RefreshCw, TrendingUp, Clock, DollarSign, BarChart3, FileText } from 'lucide-react';

/* ─── Helpers ─────────────────────────────────────────────────── */
function fmt(s) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
function fmtCur(amount, currency = 'USD') {
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2 }).format(amount); }
  catch { return `$${(amount || 0).toFixed(2)}`; }
}
function fmtH(s) { return ((s || 0) / 3600).toFixed(2) + 'h'; }

const COLORS = ['#f97316','#3b82f6','#22c55e','#8b5cf6','#ec4899','#06b6d4','#f59e0b','#ef4444'];

function presets() {
  const now = new Date(), pad = n => String(n).padStart(2, '0');
  const fmt = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const today = fmt(now);
  const wkStart = new Date(now); wkStart.setDate(now.getDate() - now.getDay());
  const moStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lmStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lmEnd   = new Date(now.getFullYear(), now.getMonth(), 0);
  const yrStart = new Date(now.getFullYear(), 0, 1);
  return [
    { label: 'Today',      start: today,       end: today },
    { label: 'This Week',  start: fmt(wkStart), end: today },
    { label: 'This Month', start: fmt(moStart), end: today },
    { label: 'Last Month', start: fmt(lmStart), end: fmt(lmEnd) },
    { label: 'This Year',  start: fmt(yrStart), end: today },
  ];
}

/* ─── CSV Export ─────────────────────────────────────────────── */
function exportCSV(rows, filename) {
  const h = ['Project','Task','Subtask','Type','Hours','Rate','Currency','Amount','Entries','Avg Activity'];
  const body = rows.map(r => [
    `"${r.project_name||''}"`, `"${r.task_name||''}"`, `"${r.subtask_name||''}"`,
    r.entry_type || 'auto',
    ((r.total_seconds||0)/3600).toFixed(2),
    (r.hourly_rate||0).toFixed(2),
    r.currency || 'USD',
    (r.amount||0).toFixed(2),
    r.entry_count || 0,
    `${Math.round(r.avg_activity||0)}%`,
  ].join(','));
  const blob = new Blob([[h.join(','), ...body].join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
}

/* ─── PDF Export (jsPDF + autoTable) ────────────────────────── */
async function exportPDF(rows, daily, filters, totals) {
  try {
    const { jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();

    /* ── Header ── */
    doc.setFillColor(15, 32, 68);          // dark navy (logo color)
    doc.rect(0, 0, W, 22, 'F');
    doc.setFontSize(16); doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('TimeTracker Pro', 14, 14);
    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    doc.setTextColor(180, 200, 255);
    doc.text('Time & Earnings Report', 14, 20);

    /* ── Period & totals ── */
    doc.setTextColor(100, 100, 100); doc.setFontSize(9);
    doc.text(`Period: ${filters.start_date} — ${filters.end_date}`, 14, 30);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 30, 30);
    doc.text([
      `Total Hours: ${fmtH(totals.seconds)}`,
      `Total Earnings: ${fmtCur(totals.amount)}`,
      `Entries: ${totals.entries}`,
    ].join('    '), 14, 37);

    /* ── Main table ── */
    autoTable(doc, {
      startY: 44,
      head: [['Project','Task','Subtask','Type','Hours','Rate','Amount','Activity']],
      body: rows.map(r => [
        r.project_name || '',
        r.task_name    || '—',
        r.subtask_name || '—',
        r.entry_type === 'manual' ? 'Manual' : 'Auto',
        fmtH(r.total_seconds),
        r.hourly_rate > 0 ? `${r.hourly_rate} ${r.currency}/hr` : '—',
        r.amount > 0 ? fmtCur(r.amount, r.currency) : '—',
        r.avg_activity > 0 ? `${Math.round(r.avg_activity)}%` : '—',
      ]),
      foot: [['','','','TOTAL', fmtH(totals.seconds), '', fmtCur(totals.amount), '']],
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [249, 115, 22], textColor: [255,255,255], fontStyle: 'bold', fontSize: 8 },
      footStyles: { fillColor: [30, 30, 30],   textColor: [255,255,255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 248, 248] },
      columnStyles: {
        4: { halign: 'right' }, 5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold' }, 7: { halign: 'right' },
      },
    });

    /* ── Daily breakdown (2nd page) ── */
    if (daily.length > 0) {
      doc.addPage();
      doc.setFontSize(12); doc.setFont('helvetica', 'bold'); doc.setTextColor(30,30,30);
      doc.text('Daily Breakdown', 14, 16);
      autoTable(doc, {
        startY: 22,
        head: [['Date','Hours','Earnings']],
        body: daily.map(d => [
          d.date,
          fmtH(d.total_seconds),
          fmtCur(d.amount||0),
        ]),
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [59, 130, 246], textColor: [255,255,255], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 248, 248] },
        columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
      });
    }

    /* ── Footer on all pages ── */
    const pages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFontSize(7); doc.setFont('helvetica', 'normal'); doc.setTextColor(160,160,160);
      doc.text(`Generated by TimeTracker Pro — Developed by Ariful Alam`, 14, doc.internal.pageSize.getHeight() - 6);
      doc.text(`Page ${i} of ${pages}`, W - 14, doc.internal.pageSize.getHeight() - 6, { align: 'right' });
    }

    doc.save(`TTP_Report_${filters.start_date}_${filters.end_date}.pdf`);
  } catch (e) {
    console.error('PDF export error:', e);
    alert('PDF export failed. Make sure jspdf is installed:\n\nnpm install jspdf jspdf-autotable');
  }
}

/* ─── Stat Card ──────────────────────────────────────────────── */
function StatCard({ label, value, sub, icon: Icon, color }) {
  return (
    <div className="card" style={{ padding: '16px 18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <span className="label-caps">{label}</span>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={14} color={color} />
        </div>
      </div>
      <div style={{ fontFamily: 'Syne, sans-serif', fontSize: 24, fontWeight: 700, color: 'var(--text)', lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

/* ─── Recharts tooltip ───────────────────────────────────────── */
const TT = { contentStyle: { background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--text)', fontSize: 12 }, cursor: { fill: 'var(--accent-dim)' } };

/* ─── Main component ─────────────────────────────────────────── */
export default function Reports({ api, projects }) {
  const today     = new Date().toISOString().slice(0,10);
  const monthStart = `${today.slice(0,7)}-01`;
  const PRESETS   = presets();

  const [filters, setFilters] = useState({ start_date: monthStart, end_date: today, project_id: '', entry_type: '' });
  const [report,  setReport]  = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab]         = useState('summary'); // summary | daily | breakdown
  const set = (k, v) => setFilters(f => ({ ...f, [k]: v }));

  const generate = useCallback(async () => {
    setLoading(true);
    try {
      const f = { ...filters };
      if (f.project_id) f.project_id = parseInt(f.project_id);
      setReport(await api.reports.generate(f));
    } finally { setLoading(false); }
  }, [filters]);

  const totals = report ? {
    seconds: report.rows.reduce((a,r) => a + (r.total_seconds||0), 0),
    amount:  report.rows.reduce((a,r) => a + (r.amount||0), 0),
    entries: report.rows.reduce((a,r) => a + (r.entry_count||0), 0),
    avgAct:  report.rows.length ? Math.round(report.rows.reduce((a,r)=>a+(r.avg_activity||0),0)/report.rows.length) : 0,
  } : { seconds:0, amount:0, entries:0, avgAct:0 };

  const projTotals = report ? Object.values(
    report.rows.reduce((acc, r) => {
      if (!acc[r.project_name]) acc[r.project_name] = { name: r.project_name, seconds: 0, amount: 0, color: r.project_color };
      acc[r.project_name].seconds += r.total_seconds||0;
      acc[r.project_name].amount  += r.amount||0;
      return acc;
    }, {})
  ).sort((a,b) => b.seconds - a.seconds) : [];

  const dailyData = (report?.daily||[]).map(d => ({
    date: d.date.slice(5),
    hours: +((d.total_seconds||0)/3600).toFixed(2),
    amount: +((d.amount||0).toFixed(2)),
  }));

  const isPreset = (p) => filters.start_date === p.start && filters.end_date === p.end;

  return (
    <div className="page-root">

      {/* ── Header + Filters ─────────────────────────────────── */}
      <div className="page-header">
        <div>
          <div className="page-title">Reports</div>
          <div className="page-sub">Analyze time and earnings by project, task, and subtask</div>
        </div>
        {report && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary" onClick={() => exportCSV(report.rows, `TTP_${filters.start_date}_${filters.end_date}.csv`)}>
              <Download size={14} /> CSV
            </button>
            <button className="btn btn-secondary"
              onClick={() => exportPDF(report.rows, report.daily||[], filters, totals)}
              style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.3)' }}>
              <FileText size={14} /> PDF
            </button>
            <button className="btn btn-primary" onClick={generate} disabled={loading}>
              {loading ? <RefreshCw size={14} className="spin" /> : <RefreshCw size={14} />}
              Refresh
            </button>
          </div>
        )}
        {!report && (
          <button className="btn btn-primary" onClick={generate} disabled={loading}>
            {loading ? <RefreshCw size={14} className="spin" /> : <BarChart3 size={14} />}
            Generate Report
          </button>
        )}
      </div>

      {/* ── Filter bar ───────────────────────────────────────── */}
      <div style={{ padding: '10px 24px 0', flexShrink: 0 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
          {PRESETS.map(p => (
            <button key={p.label} className="btn btn-secondary btn-sm"
              style={{ fontSize: 11, background: isPreset(p) ? 'var(--accent-dim)' : '', borderColor: isPreset(p) ? 'var(--accent)' : '', color: isPreset(p) ? 'var(--accent)' : '' }}
              onClick={() => setFilters(f => ({ ...f, start_date: p.start, end_date: p.end }))}>
              {p.label}
            </button>
          ))}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input className="input" type="date" style={{ width: 140 }} value={filters.start_date} onChange={e => set('start_date', e.target.value)} />
            <span style={{ color: 'var(--muted)' }}>→</span>
            <input className="input" type="date" style={{ width: 140 }} value={filters.end_date} onChange={e => set('end_date', e.target.value)} />
          </div>
          <select className="input" style={{ width: 150 }} value={filters.project_id} onChange={e => set('project_id', e.target.value)}>
            <option value="">All Projects</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="input" style={{ width: 120 }} value={filters.entry_type} onChange={e => set('entry_type', e.target.value)}>
            <option value="">All Types</option>
            <option value="auto">⏱ Auto</option>
            <option value="manual">✎ Manual</option>
          </select>
        </div>

        {/* View tabs */}
        {report && (
          <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid var(--border)' }}>
            {[['summary','Summary'],['daily','Daily Chart'],['breakdown','Breakdown']].map(([v,l]) => (
              <button key={v} onClick={() => setTab(v)} style={{
                padding: '8px 18px', background: 'transparent', border: 'none', cursor: 'pointer',
                color: tab===v ? 'var(--accent)' : 'var(--muted)', fontSize: 13, fontWeight: 500,
                borderBottom: tab===v ? '2px solid var(--accent)' : '2px solid transparent', marginBottom: -1,
              }}>{l}</button>
            ))}
          </div>
        )}
      </div>

      {/* ── Content ──────────────────────────────────────────── */}
      <div className="page-body">
        {!report ? (
          <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--muted)' }}>
            <BarChart3 size={48} color="var(--border)" style={{ marginBottom: 16 }} />
            <div style={{ fontSize: 16, color: 'var(--text-dim)', marginBottom: 8 }}>No report yet</div>
            <div style={{ fontSize: 13, marginBottom: 20 }}>Select a date range and click Generate Report</div>
            <button className="btn btn-primary" onClick={generate} disabled={loading}>
              {loading ? <RefreshCw size={14} className="spin" /> : <BarChart3 size={14} />}
              Generate Report
            </button>
          </div>
        ) : tab === 'summary' ? (

          /* ─── Summary ─────────────────────────────────────── */
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
              <StatCard label="Total Hours"  value={fmt(totals.seconds)} sub={`${(totals.seconds/3600).toFixed(1)}h`}   icon={Clock}      color="#f97316" />
              <StatCard label="Total Earned" value={fmtCur(totals.amount)} sub={`${totals.entries} entries`}            icon={DollarSign} color="#22c55e" />
              <StatCard label="Avg Activity" value={`${totals.avgAct}%`} sub="mouse + keyboard"                         icon={TrendingUp} color="#3b82f6" />
              <StatCard label="Projects"     value={projTotals.length} sub="worked on"                                  icon={BarChart3}  color="#8b5cf6" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 20 }}>
              {/* Bar chart */}
              <div className="card" style={{ padding: 18 }}>
                <div className="label-caps" style={{ marginBottom: 14 }}>Hours by Project</div>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={projTotals.map(p=>({ name: p.name.length>13?p.name.slice(0,13)+'…':p.name, hours: +(p.seconds/3600).toFixed(2), color: p.color }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fill:'var(--muted)', fontSize:11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill:'var(--muted)', fontSize:11 }} axisLine={false} tickLine={false} unit="h" />
                    <Tooltip {...TT} formatter={v=>[`${v}h`,'Hours']} />
                    <Bar dataKey="hours" radius={[3,3,0,0]}>
                      {projTotals.map((p,i)=><Cell key={i} fill={p.color||COLORS[i%COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Pie chart */}
              <div className="card" style={{ padding: 18 }}>
                <div className="label-caps" style={{ marginBottom: 14 }}>Time Distribution</div>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <ResponsiveContainer width="55%" height={200}>
                    <PieChart>
                      <Pie data={projTotals.map(p=>({ name:p.name, value:+(p.seconds/3600).toFixed(2) }))} cx="50%" cy="50%" innerRadius={48} outerRadius={78} paddingAngle={2} dataKey="value">
                        {projTotals.map((p,i)=><Cell key={i} fill={p.color||COLORS[i%COLORS.length]} />)}
                      </Pie>
                      <Tooltip {...TT} formatter={v=>[`${v}h`]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{ flex: 1 }}>
                    {projTotals.map((p,i)=>(
                      <div key={i} style={{ display:'flex', alignItems:'center', gap:7, marginBottom:6 }}>
                        <div style={{ width:8, height:8, borderRadius:'50%', background:p.color||COLORS[i%COLORS.length], flexShrink:0 }} />
                        <span style={{ fontSize:11, color:'var(--text-dim)', flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.name}</span>
                        <span style={{ fontSize:11, color:'var(--muted)', fontFamily:'IBM Plex Mono,monospace', flexShrink:0 }}>{+(p.seconds/3600).toFixed(1)}h</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="card" style={{ overflow:'hidden' }}>
              <div style={{ overflowX:'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Project</th><th>Task</th><th>Subtask</th><th>Type</th>
                      <th style={{textAlign:'right'}}>Hours</th>
                      <th style={{textAlign:'right'}}>Rate</th>
                      <th style={{textAlign:'right'}}>Amount</th>
                      <th style={{textAlign:'right'}}>Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((r,i)=>(
                      <tr key={i}>
                        <td>
                          <div style={{display:'flex',alignItems:'center',gap:7}}>
                            <div style={{width:8,height:8,borderRadius:'50%',background:r.project_color||'var(--accent)',flexShrink:0}} />
                            <span style={{fontWeight:500}}>{r.project_name}</span>
                          </div>
                        </td>
                        <td style={{color:'var(--text-dim)'}}>{r.task_name||'—'}</td>
                        <td style={{color:'var(--muted)'}}>{r.subtask_name||'—'}</td>
                        <td>
                          <span className="badge" style={{ background: r.entry_type==='manual'?'rgba(139,92,246,0.12)':'var(--accent-dim)', color: r.entry_type==='manual'?'var(--purple)':'var(--accent)', fontSize:9 }}>
                            {r.entry_type==='manual'?'✎ manual':'⏱ auto'}
                          </span>
                        </td>
                        <td style={{textAlign:'right',fontFamily:'IBM Plex Mono,monospace',fontSize:12}}>{fmtH(r.total_seconds)}</td>
                        <td style={{textAlign:'right',fontSize:12,color:'var(--muted)'}}>{r.hourly_rate>0?`${r.hourly_rate}/${r.currency||'USD'}`:'—'}</td>
                        <td style={{textAlign:'right',fontFamily:'IBM Plex Mono,monospace',fontSize:12,fontWeight:r.amount>0?600:400,color:r.amount>0?'var(--green)':'var(--muted)'}}>
                          {r.amount>0?fmtCur(r.amount,r.currency):'—'}
                        </td>
                        <td style={{textAlign:'right',fontSize:12,color:(r.avg_activity||0)>50?'var(--green)':'var(--muted)'}}>
                          {r.avg_activity>0?`${Math.round(r.avg_activity)}%`:'—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4} style={{padding:'10px 12px',fontWeight:600,color:'var(--muted)',fontSize:12}}>TOTAL</td>
                      <td style={{textAlign:'right',fontFamily:'IBM Plex Mono,monospace',fontWeight:600,padding:'10px 12px'}}>{fmtH(totals.seconds)}</td>
                      <td />
                      <td style={{textAlign:'right',fontFamily:'IBM Plex Mono,monospace',fontWeight:700,color:'var(--green)',fontSize:14,padding:'10px 12px'}}>{fmtCur(totals.amount)}</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>

        ) : tab === 'daily' ? (

          /* ─── Daily Chart ─────────────────────────────────── */
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
            <div className="card" style={{ padding:20 }}>
              <div className="label-caps" style={{ marginBottom:14 }}>Daily Hours</div>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" tick={{ fill:'var(--muted)', fontSize:11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill:'var(--muted)', fontSize:11 }} axisLine={false} tickLine={false} unit="h" />
                  <Tooltip {...TT} formatter={v=>[`${v}h`,'Hours']} />
                  <Bar dataKey="hours" fill="var(--accent)" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="card" style={{ padding:20 }}>
              <div className="label-caps" style={{ marginBottom:14 }}>Daily Earnings</div>
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" tick={{ fill:'var(--muted)', fontSize:11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill:'var(--muted)', fontSize:11 }} axisLine={false} tickLine={false} unit="$" />
                  <Tooltip {...TT} formatter={v=>[`$${v}`,'Earnings']} />
                  <Line type="monotone" dataKey="amount" stroke="var(--green)" strokeWidth={2.5} dot={{ fill:'var(--green)', r:3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

        ) : (

          /* ─── Breakdown ───────────────────────────────────── */
          <div>
            {(() => {
              const proj = {};
              report.rows.forEach(r => {
                if (!proj[r.project_id]) proj[r.project_id] = { ...r, taskMap:{} };
                if (r.task_id) {
                  if (!proj[r.project_id].taskMap[r.task_id]) proj[r.project_id].taskMap[r.task_id] = { ...r, subs:[] };
                  if (r.subtask_id) proj[r.project_id].taskMap[r.task_id].subs.push(r);
                }
              });
              return Object.values(proj).map((p, pi) => (
                <div key={p.project_id} className="card" style={{ marginBottom:10, overflow:'hidden' }}>
                  <div style={{ padding:'13px 16px', background:'var(--surface2)', display:'flex', alignItems:'center', gap:10, borderBottom:'1px solid var(--border)' }}>
                    <div style={{ width:10, height:10, borderRadius:'50%', background:p.project_color||COLORS[pi%COLORS.length] }} />
                    <span style={{ fontFamily:'Syne,sans-serif', fontWeight:700, fontSize:14, flex:1 }}>{p.project_name}</span>
                    <span style={{ fontFamily:'IBM Plex Mono,monospace', fontSize:12, color:'var(--text-dim)' }}>
                      {fmtH(Object.values(p.taskMap).reduce((a,t)=>a+(t.total_seconds||0),0)||p.total_seconds)}
                    </span>
                    {(p.amount>0||Object.values(p.taskMap).some(t=>t.amount>0)) && (
                      <span style={{ fontFamily:'IBM Plex Mono,monospace', fontSize:13, color:'var(--green)', fontWeight:700 }}>
                        {fmtCur(Object.values(p.taskMap).reduce((a,t)=>a+(t.amount||0),0)||p.amount, p.currency)}
                      </span>
                    )}
                  </div>
                  {Object.values(p.taskMap).map(t=>(
                    <div key={t.task_id}>
                      <div style={{ padding:'9px 16px 9px 32px', display:'flex', alignItems:'center', gap:10, background:'var(--surface)', borderBottom:'1px solid var(--border)' }}>
                        <span style={{ flex:1, fontSize:13, color:'var(--text-dim)' }}>↳ {t.task_name}</span>
                        <span style={{ fontFamily:'IBM Plex Mono,monospace', fontSize:11, color:'var(--muted)' }}>{fmtH(t.total_seconds)}</span>
                        {t.amount>0&&<span style={{ fontSize:11, color:'var(--muted)', fontFamily:'IBM Plex Mono,monospace' }}>{fmtCur(t.amount,t.currency)}</span>}
                      </div>
                      {t.subs.map(s=>(
                        <div key={s.subtask_id} style={{ padding:'7px 16px 7px 52px', display:'flex', alignItems:'center', gap:10, background:'var(--bg)', borderBottom:'1px solid var(--border)' }}>
                          <span style={{ flex:1, fontSize:12, color:'var(--muted)' }}>· {s.subtask_name}</span>
                          <span style={{ fontSize:11, color:'var(--muted2)', fontFamily:'IBM Plex Mono,monospace' }}>{fmtH(s.total_seconds)}</span>
                          {s.amount>0&&<span style={{ fontSize:11, color:'var(--muted2)', fontFamily:'IBM Plex Mono,monospace' }}>{fmtCur(s.amount,s.currency)}</span>}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ));
            })()}
            {totals.seconds > 0 && (
              <div style={{ display:'flex', justifyContent:'flex-end', gap:24, padding:'14px 4px', borderTop:'1px solid var(--border)', marginTop:8 }}>
                <span style={{ color:'var(--muted)', fontSize:13 }}>Grand Total</span>
                <span style={{ fontFamily:'IBM Plex Mono,monospace', fontSize:15, fontWeight:600 }}>{fmt(totals.seconds)}</span>
                {totals.amount>0&&<span style={{ fontFamily:'IBM Plex Mono,monospace', fontSize:16, color:'var(--green)', fontWeight:700 }}>{fmtCur(totals.amount)}</span>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
