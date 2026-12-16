import clsx from 'clsx';
import styles from './Card.module.css';

export function Card({ as: Tag = 'section', padded = false, clip = false, className, children, ...props }) {
  return (
    <Tag className={clsx(styles.card, padded && styles.padded, clip && styles.clip, className)} {...props}>
      {children}
    </Tag>
  );
}

export function CardHeader({ title, subtitle, actions, as: H = 'h2' }) {
  return (
    <div className={styles.header}>
      <div style={{ minWidth: 0 }}>
        <H className={styles.title}>{title}</H>
        {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export function CardBody({ className, children }) {
  return <div className={clsx(styles.body, className)}>{children}</div>;
}

export function CardFooter({ children }) {
  return <div className={styles.footer}>{children}</div>;
}
