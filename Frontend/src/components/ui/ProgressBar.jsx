const TONES = {
  brand: 'var(--c-brand-600)',
  success: 'var(--c-success-fill)',
  warning: 'var(--c-warning-fill)',
  danger: 'var(--c-danger-fill)',
  muted: '#a3aebf',
};

/**
 * value/max progress with an optional threshold marker (e.g. 75% attendance).
 * `label` is announced to screen readers.
 */
export function ProgressBar({ value, max = 100, tone = 'brand', threshold, height = 6, label }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      style={{ position: 'relative', width: '100%', height, borderRadius: 99, background: '#e9edf3' }}
    >
      <div style={{ width: `${pct}%`, height: '100%', borderRadius: 99, background: TONES[tone] ?? TONES.brand, transition: 'width .3s' }} />
      {threshold !== undefined && (
        <span
          aria-hidden="true"
          title={`Minimum ${threshold}%`}
          style={{ position: 'absolute', left: `${threshold}%`, top: -3, bottom: -3, width: 2, borderRadius: 2, background: 'var(--c-ink)' }}
        />
      )}
    </div>
  );
}
