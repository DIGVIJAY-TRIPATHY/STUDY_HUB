import clsx from 'clsx';
import { Icon } from './Icon';
import { Button } from './Button';
import styles from './Feedback.module.css';

export function EmptyState({ icon = 'check', title, description, action }) {
  return (
    <div className={styles.empty}>
      <span className={styles.emptyIcon}>
        <Icon name={icon} size={24} />
      </span>
      <div className={styles.emptyTitle}>{title}</div>
      {description && <p className={styles.emptyText}>{description}</p>}
      {action && <div style={{ marginTop: 10 }}>{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Couldn’t load this' }) {
  const status = error?.status;
  const message =
    status === 403
      ? 'You don’t have permission to view this.'
      : status === 404
        ? 'This item doesn’t exist or was removed.'
        : (error?.message ?? 'Something went wrong. Please try again.');
  return (
    <div className={styles.empty} role="alert">
      <span className={clsx(styles.emptyIcon, styles.errorIcon)}>
        <Icon name={status === 403 ? 'lock' : 'alert'} size={24} />
      </span>
      <div className={styles.emptyTitle}>{status === 403 ? 'No access' : title}</div>
      <p className={styles.emptyText}>
        {message}
        {error?.requestId && <span className="small"> (Ref: {error.requestId})</span>}
      </p>
      {onRetry && status !== 403 && status !== 404 && (
        <div style={{ marginTop: 10 }}>
          <Button variant="primary" size="sm" icon="refresh" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

export function Skeleton({ width = '100%', height = 12, radius = 6, style }) {
  return <span className={styles.skeleton} style={{ display: 'block', width, height, borderRadius: radius, ...style }} aria-hidden="true" />;
}

export function SkeletonRows({ rows = 4 }) {
  return (
    <div aria-busy="true" aria-label="Loading" style={{ padding: '6px 20px' }}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="row" style={{ padding: '10px 0' }}>
          <Skeleton width={36} height={36} radius={9} />
          <div className="grow stack-sm">
            <Skeleton width={`${60 + ((i * 13) % 30)}%`} height={11} />
            <Skeleton width={`${35 + ((i * 7) % 20)}%`} height={9} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div className={styles.center} role="status">
      <span className={styles.spinner} />
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** KPI tile. Only use for metrics someone can act on. */
export function StatTile({ label, value, suffix, hint, trend, icon }) {
  return (
    <div className={styles.stat}>
      <div className={styles.statLabel}>
        {icon && <Icon name={icon} size={15} />}
        {label}
      </div>
      <div className={styles.statValue}>
        {value}
        {suffix && <span className={styles.statSuffix}> {suffix}</span>}
      </div>
      {hint && <div className={clsx(styles.statHint, trend === 'up' && styles.up, trend === 'down' && styles.down)}>{hint}</div>}
    </div>
  );
}
