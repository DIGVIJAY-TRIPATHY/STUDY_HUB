/** Simple vertical bar chart. data: [{ label, value, highlight? }] — value is a percentage. */
export function BarChart({ data, height = 180, title }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <figure style={{ margin: 0 }} aria-label={title}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height }} role="list">
        {data.map((d) => (
          <div key={d.label} role="listitem" aria-label={`${d.label}: ${d.value}%`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
            <span className="small muted num">{d.value}%</span>
            <span style={{ width: '70%', maxWidth: 36, height: `${(d.value / max) * (height - 44)}px`, minHeight: d.value ? 2 : 0, background: d.highlight ? 'var(--c-danger-fill)' : 'var(--c-brand-600)', borderRadius: '4px 4px 0 0' }} />
            <span className="small strong">{d.label}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}
