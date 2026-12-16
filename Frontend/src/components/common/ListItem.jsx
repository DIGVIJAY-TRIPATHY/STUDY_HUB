import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Icon } from '@/components/ui';
import styles from './ListItem.module.css';

export function IconTile({ icon, tone = 'neutral', size = 36, children }) {
  return (
    <span className={clsx(styles.tile, styles[tone])} style={{ width: size, height: size }} aria-hidden="true">
      {children ?? <Icon name={icon} size={Math.round(size / 2)} />}
    </span>
  );
}

/**
 * Standard list row. Renders a Link when `to` is set, a button when `onClick` is set.
 */
export function ListItem({ to, onClick, leading, title, subtitle, trailing, highlight, wrap, className, children }) {
  const content = (
    <>
      {leading}
      <div className={styles.body}>
        <div className={styles.title}>{title}</div>
        {subtitle && <div className={styles.sub}>{subtitle}</div>}
        {children}
      </div>
      {trailing}
    </>
  );
  const cls = clsx(styles.item, highlight && styles.highlight, wrap && styles.wrap, className);
  if (to) return <Link to={to} className={cls}>{content}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{content}</button>;
  return <div className={cls}>{content}</div>;
}
