import React from 'react';

/* ─── Clock + Progress-Arc SVG ──────────────────────────────────────────────
   Matches the uploaded TimeTracker Pro brand image:
   • Dark-navy rounded-square shell
   • White clock face with hands at ~10:10
   • Light-blue segmented progress arc at top-right
   • Tick marks at 12/3/6/9
──────────────────────────────────────────────────────────────────────────── */
export function AppIcon({ size = 32, rounded = true }) {
  const r = size / 2;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      {/* Shell */}
      {rounded ? (
        <rect x="1" y="1" width="98" height="98" rx="22" ry="22"
          fill="#0f2044"
          style={{ filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.4))' }} />
      ) : (
        <circle cx="50" cy="50" r="49" fill="#0f2044"
          style={{ filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.4))' }} />
      )}

      {/* Outer ring */}
      <circle cx="50" cy="50" r="33" fill="none"
        stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />

      {/* Tick marks */}
      {[0, 90, 180, 270].map((angle, i) => {
        const rad = (angle - 90) * Math.PI / 180;
        const x1 = 50 + 33 * Math.cos(rad);
        const y1 = 50 + 33 * Math.sin(rad);
        const x2 = 50 + 27 * Math.cos(rad);
        const y2 = 50 + 27 * Math.sin(rad);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
          stroke="rgba(255,255,255,0.55)" strokeWidth={i === 0 ? 2.5 : 1.5}
          strokeLinecap="round" />;
      })}

      {/* Hour hand → pointing toward 10 */}
      <line x1="50" y1="50" x2="33" y2="31"
        stroke="white" strokeWidth="3.5" strokeLinecap="round" />
      {/* Minute hand → pointing toward 2 */}
      <line x1="50" y1="50" x2="67" y2="34"
        stroke="white" strokeWidth="2.5" strokeLinecap="round" />

      {/* Center cap */}
      <circle cx="50" cy="50" r="4" fill="white" />
      <circle cx="50" cy="50" r="2" fill="#0f2044" />

      {/* Progress-arc segments — light-blue dashes, top arc ~315°–45° */}
      {[
        { start: 310, end: 325, opacity: 0.5 },
        { start: 330, end: 345, opacity: 0.7 },
        { start: 350, end: 5,   opacity: 0.9 },
        { start: 10,  end: 25,  opacity: 0.8 },
        { start: 30,  end: 45,  opacity: 0.5 },
      ].map(({ start, end, opacity }, i) => {
        const toRad = deg => (deg - 90) * Math.PI / 180;
        const RAD = 36; // arc radius
        const x1 = 50 + RAD * Math.cos(toRad(start));
        const y1 = 50 + RAD * Math.sin(toRad(start));
        const x2 = 50 + RAD * Math.cos(toRad(end));
        const y2 = 50 + RAD * Math.sin(toRad(end));
        // Determine large-arc flag
        const diff = ((end - start) + 360) % 360;
        const largeArc = diff > 180 ? 1 : 0;
        return (
          <path key={i}
            d={`M ${x1} ${y1} A ${RAD} ${RAD} 0 ${largeArc} 1 ${x2} ${y2}`}
            fill="none"
            stroke="#60b4ff"
            strokeWidth="4.5"
            strokeLinecap="round"
            opacity={opacity}
          />
        );
      })}
    </svg>
  );
}

/* ─── Full wordmark logo ────────────────────────────────────────────────── */
export function LogoFull({ size = 22 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 9, userSelect: 'none' }}>
      <AppIcon size={size + 10} rounded />
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 0, lineHeight: 1 }}>
        <span style={{
          fontFamily: 'Syne, sans-serif', fontWeight: 800,
          fontSize: size, color: '#1e3a8a', letterSpacing: '-0.03em',
        }}>Time</span>
        <span style={{
          fontFamily: 'Syne, sans-serif', fontWeight: 700,
          fontSize: size, color: '#2563eb', letterSpacing: '-0.03em',
        }}>Tracker</span>
        <span style={{
          fontFamily: 'Syne, sans-serif', fontWeight: 700,
          fontSize: size * 0.82, color: '#3b82f6', fontStyle: 'italic',
          marginLeft: 5,
        }}>Pro</span>
      </div>
    </div>
  );
}

/* ─── Small inline icon for titlebar (adapts to theme) ─────────────────── */
export function TitlebarIcon({ size = 22, theme = 'dark' }) {
  return <AppIcon size={size} rounded />;
}

export default AppIcon;
