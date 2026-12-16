import { useNavigate } from 'react-router-dom';
import { Avatar, Icon, Menu, useToast } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { ROLE_LABEL } from '@/config/constants';
import { PATHS } from '@/config/paths';
import { env } from '@/config/env';
import { api } from '@/lib/http';
import styles from './AppShell.module.css';

export function AccountMenu({ compact = false }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const items = [
    { label: 'Profile & settings', icon: 'user', onSelect: () => navigate(PATHS.profile) },
    ...(env.demoMode
      ? [
          {
            label: 'Reset demo data',
            icon: 'refresh',
            onSelect: async () => {
              try {
                await api.post('/demo/reset');
                window.location.assign(PATHS.signIn);
              } catch (e) {
                toast.error('Couldn’t reset demo data', e.message);
              }
            },
          },
        ]
      : []),
    'divider',
    { label: 'Sign out', icon: 'logout', danger: true, onSelect: signOut },
  ];

  return (
    <Menu
      width={250}
      header={
        <div style={{ padding: '8px 10px 10px', borderBottom: '1px solid var(--c-line-2)', marginBottom: 6 }}>
          <div className="strong truncate">{user.fullName}</div>
          <div className="small muted truncate">{user.email}</div>
        </div>
      }
      items={items}
      trigger={(props) =>
        compact ? (
          <button type="button" aria-label="Account menu" {...props} style={{ padding: 6 }}>
            <Avatar name={user.fullName} src={user.avatar} size={32} />
          </button>
        ) : (
          <button type="button" className={styles.me} {...props}>
            <Avatar name={user.fullName} src={user.avatar} size={34} />
            <span className="hide-mobile">
              <span className={styles.meName} style={{ display: 'block' }}>
                {user.fullName}
              </span>
              <span className={styles.meRole}>{ROLE_LABEL[user.role]}</span>
            </span>
            <Icon name="chevron-down" size={15} />
          </button>
        )
      }
    />
  );
}
