import styles from './Tabs.module.css';

/** items: [{ value, label, count? }] — controlled tabs (state usually lives in the URL). */
export function Tabs({ items, value, onChange, label = 'Sections' }) {
  const onKeyDown = (e) => {
    const i = items.findIndex((t) => t.value === value);
    if (e.key === 'ArrowRight') onChange(items[(i + 1) % items.length].value);
    if (e.key === 'ArrowLeft') onChange(items[(i - 1 + items.length) % items.length].value);
  };
  return (
    <div className={styles.tabs} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          tabIndex={t.value === value ? 0 : -1}
          className={styles.tab}
          onClick={() => onChange(t.value)}
        >
          {t.label}
          {t.count !== undefined && t.count !== null && <span className={styles.count}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Single-select filter chips. */
export function ChipGroup({ items, value, onChange, label = 'Filter' }) {
  return (
    <div className={styles.chips} role="group" aria-label={label}>
      {items.map((t) => (
        <button
          key={t.value}
          type="button"
          aria-pressed={t.value === value}
          className={styles.chip}
          onClick={() => onChange(t.value)}
        >
          {t.label}
          {t.count !== undefined && t.count !== null && <span className="num">· {t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SegmentedControl({ items, value, onChange, label }) {
  return (
    <div className={styles.seg} role="radiogroup" aria-label={label}>
      {items.map((t) => (
        <button
          key={t.value}
          type="button"
          role="radio"
          aria-checked={t.value === value}
          className={styles.segItem}
          onClick={() => onChange(t.value)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
