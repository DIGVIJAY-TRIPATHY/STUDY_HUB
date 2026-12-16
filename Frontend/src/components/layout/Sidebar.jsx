import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import { Icon } from '@/components/ui';
import { env } from '@/config/env';
import { PATHS } from '@/config/paths';
import { Logo } from './Logo';
import { useNavigation } from './useNavigation';
import styles from './AppShell.module.css';

function NavItem({ item }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={item.label}
      className={({ isActive }) => clsx(styles.navItem, isActive && styles.active)}
    >
      <Icon name={item.icon} size={18} />
      <span className={styles.navLabel}>{item.label}</span>
      {item.count > 0 && (
        <span className={styles.count} aria-label={`${item.count} pending`}>
          {item.count > 99 ? '99+' : item.count}
        </span>
      )}
    </NavLink>
  );
}

export function Sidebar() {
  const { primary, secondary } = useNavigation();
  return (
    <aside className={styles.sidebar} aria-label="Main">
      <Logo />
      <div className={styles.inst}>
        <span style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--c-neutral-bg)', display: 'grid', placeItems: 'center', flex: 'none' }}>
          <Icon name="building" size={16} />
        </span>
        <div className={styles.instName}>{env.institutionName}</div>
      </div>
      <nav aria-label="Academics">
        <div className={styles.group}>Academics</div>
        {primary.map((item) => (
          <NavItem key={item.key} item={item} />
        ))}
      </nav>
      {secondary && (
        <nav aria-label={secondary.title}>
          <div className={styles.group} style={{ marginTop: 8 }}>
            {secondary.title}
          </div>
          {secondary.items.map((item) => (
            <NavItem key={item.key} item={item} />
          ))}
        </nav>
      )}
      <div className={styles.sidebarFoot}>
        <NavItem item={{ key: 'profile', label: 'Profile & settings', icon: 'user', to: PATHS.profile }} />
      </div>
    </aside>
  );
}
