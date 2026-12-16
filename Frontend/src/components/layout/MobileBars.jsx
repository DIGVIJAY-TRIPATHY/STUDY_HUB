import { useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Icon, IconButton, Modal, Badge } from '@/components/ui';
import { env } from '@/config/env';
import { PATHS } from '@/config/paths';
import { useAuth } from '@/context/AuthContext';
import { NotificationBell } from './NotificationBell';
import { AccountMenu } from './AccountMenu';
import { useNavigation } from './useNavigation';
import styles from './AppShell.module.css';

function matchItem(items, pathname) {
  let best = null;
  items.forEach((i) => {
    const hit = i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(`${i.to}/`);
    if (hit && (!best || i.to.length > best.to.length)) best = i;
  });
  return best;
}

export function MobileAppBar() {
  const { all } = useNavigation();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const { title, nested } = useMemo(() => {
    if (pathname === PATHS.profile) return { title: 'Profile', nested: false };
    const item = matchItem(all, pathname);
    return { title: item?.short ?? item?.label ?? env.appName, nested: Boolean(item && pathname !== item.to) };
  }, [all, pathname]);

  return (
    <header className={styles.appbar}>
      {nested ? (
        <IconButton icon="chevron-left" label="Back" onClick={() => navigate(-1)} />
      ) : (
        <span className={styles.logoMark} style={{ marginRight: 8 }}>
          <Icon name="cap" size={17} strokeWidth={2} />
        </span>
      )}
      <h1 className={styles.appbarTitle}>{title}</h1>
      {env.demoMode && (
        <Badge tone="warning" dot={false}>
          Demo
        </Badge>
      )}
      <NotificationBell />
      <AccountMenu compact />
    </header>
  );
}

export function MobileTabBar() {
  const { tabs, overflow } = useNavigation();
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const moreActive = Boolean(matchItem(overflow, pathname)) || pathname === PATHS.profile;
  const overflowCount = overflow.reduce((n, i) => n + (i.count || 0), 0);

  return (
    <>
      <nav className={styles.tabbar} aria-label="Primary">
        {tabs.map((t) => (
          <NavLink key={t.key} to={t.to} end={t.end} className={({ isActive }) => clsx(styles.tab, isActive && styles.tabActive)}>
            <span className={styles.tabPill}>
              <Icon name={t.icon} size={21} />
            </span>
            {t.short ?? t.label}
            {t.count > 0 && <span className={styles.tabCount}>{t.count > 9 ? '9+' : t.count}</span>}
          </NavLink>
        ))}
        <button type="button" className={clsx(styles.tab, moreActive && styles.tabActive)} onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
          <span className={styles.tabPill}>
            <Icon name="menu" size={21} />
          </span>
          More
          {overflowCount > 0 && <span className={styles.tabCount}>{overflowCount > 9 ? '9+' : overflowCount}</span>}
        </button>
      </nav>
      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="More" size="sm">
        <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 2 }}>
          {[...overflow, { key: 'profile', label: 'Profile & settings', icon: 'user', to: PATHS.profile }].map((i) => (
            <li key={i.key}>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  navigate(i.to);
                }}
                className="row"
                style={{ width: '100%', padding: '12px 6px', minHeight: 'var(--touch)', borderBottom: '1px solid var(--c-line-2)' }}
              >
                <Icon name={i.icon} size={20} style={{ color: 'var(--c-text-2)' }} />
                <span className="grow" style={{ textAlign: 'left', fontWeight: 500 }}>
                  {i.label}
                </span>
                {i.count > 0 && <Badge tone="danger" dot={false}>{i.count}</Badge>}
                <Icon name="chevron-right" size={18} style={{ color: 'var(--c-subtle)' }} />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={signOut} className="row danger-text" style={{ width: '100%', padding: '12px 6px', minHeight: 'var(--touch)', fontWeight: 600 }}>
              <Icon name="logout" size={20} /> Sign out
            </button>
          </li>
        </ul>
      </Modal>
    </>
  );
}
