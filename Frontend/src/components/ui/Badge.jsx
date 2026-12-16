import clsx from 'clsx';
import styles from './Badge.module.css';

/** Status is always text + colour, never colour alone (WCAG 1.4.1). */
export function Badge({ tone = 'neutral', dot = true, className, children }) {
  return (
    <span className={clsx(styles.badge, styles[tone], className)}>
      {dot && <i className={styles.dot} aria-hidden="true" />}
      {children}
    </span>
  );
}
