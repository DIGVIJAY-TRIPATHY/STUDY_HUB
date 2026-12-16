import { useId } from 'react';

/**
 * Minimal accessible multi-series line chart (SVG). Values are percentages.
 * series: [{ key, label, color }], data: [{ label, [key]: number|null }]
 */
export function LineChart({ data, series, min = 60, max = 100, threshold, height = 220, title }) {
  const id = useId();
  const W = 640;
  const H = height;
  const pad = { l: 36, r: 16, t: 12, b: 26 };
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(data.length - 1, 1);
  const y = (v) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const ticks = [min, min + (max - min) / 2, max].map((v) => Math.round(v));

  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#EEF1F5" />
            <text x={0} y={y(t) + 4} fontSize="11" fill="#64748B">{t}%</text>
          </g>
        ))}
        {threshold !== undefined && threshold >= min && (
          <g>
            <line x1={pad.l} x2={W - pad.r} y1={y(threshold)} y2={y(threshold)} stroke="#D2373E" strokeDasharray="4 4" />
            <text x={W - pad.r} y={y(threshold) - 4} fontSize="11" fill="#B42318" textAnchor="end">{threshold}% minimum</text>
          </g>
        )}
        {data.map((d, i) => (
          <text key={d.label} x={x(i)} y={H - 6} fontSize="11" fill="#64748B" textAnchor="middle">{d.label}</text>
        ))}
        {series.map((s) => {
          const pts = data.map((d, i) => (d[s.key] === null || d[s.key] === undefined ? null : [x(i), y(Math.max(min, Math.min(max, d[s.key])))])).filter(Boolean);
          return (
            <g key={s.key}>
              <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="4" fill={s.color} />}
            </g>
          );
        })}
      </svg>
      <figcaption className="row small" style={{ gap: 16, marginTop: 6 }}>
        {series.map((s) => (
          <span key={s.key} className="row" style={{ gap: 6 }}>
            <span style={{ width: 12, height: 3, borderRadius: 2, background: s.color }} /> {s.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
