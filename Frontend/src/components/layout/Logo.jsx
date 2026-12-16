import { Icon } from '@/components/ui';
import { env } from '@/config/env';
import styles from './AppShell.module.css';

export function Logo() {
  return (
    <div className={styles.logo}>
      <span className={styles.logoMark}>
        <Icon name="cap" size={18} strokeWidth={2} />
      </span>
      <span>{env.appName}</span>
    </div>
  );
}
