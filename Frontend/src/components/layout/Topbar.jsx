import { Icon } from '@/components/ui';
import { env } from '@/config/env';
import { useAppConfig } from '@/queries';
import { GlobalSearch } from './GlobalSearch';
import { NotificationBell } from './NotificationBell';
import { AccountMenu } from './AccountMenu';
import styles from './AppShell.module.css';

export function Topbar() {
  const config = useAppConfig();
  const term = config.data?.term;
  return (
    <header className={styles.topbar}>
      <GlobalSearch />
      {term && (
        <span className={styles.term} title={`Week ${term.week} of ${term.totalWeeks}`}>
          <Icon name="calendar" size={16} />
          {term.name}
          <span className="muted">· Week {term.week}</span>
        </span>
      )}
      <span style={{ flex: 1 }} />
      {env.demoMode && (
        <span className={styles.demo} title="No backend connected. Data is simulated and stored in this browser.">
          <Icon name="sparkle" size={14} /> Demo mode
        </span>
      )}
      <NotificationBell />
      <AccountMenu />
    </header>
  );
}
