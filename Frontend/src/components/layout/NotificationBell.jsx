import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState, IconButton, QueryState } from '@/components/ui';
import { useNotifications, useReadAllNotifications } from '@/queries';
import { formatRelative } from '@/lib/format';
import styles from './AppShell.module.css';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const q = useNotifications();
  const readAll = useReadAllNotifications();
  const unread = q.data?.unreadCount ?? 0;

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <IconButton
        icon="bell"
        label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        badge={unread > 0 ? <span className={styles.dot}>{unread > 9 ? '9+' : unread}</span> : null}
      />
      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 'min(380px, calc(100vw - 24px))', maxHeight: 460, overflowY: 'auto', background: 'var(--c-surface)', border: '1px solid var(--c-line)', borderRadius: 14, boxShadow: 'var(--shadow-md)', zIndex: 'var(--z-dropdown)' }}
        >
          <div className="row-between" style={{ padding: '12px 14px', borderBottom: '1px solid var(--c-line-2)' }}>
            <strong>Notifications</strong>
            <Button size="sm" variant="ghost" disabled={!unread} loading={readAll.isPending} onClick={() => readAll.mutate()}>
              Mark all read
            </Button>
          </div>
          <QueryState query={q} rows={3}>
            {(data) =>
              data.items.length === 0 ? (
                <EmptyState icon="bell" title="You’re all caught up" description="New grades, deadlines and notices will show up here." />
              ) : (
                <ul style={{ listStyle: 'none', padding: 0 }}>
                  {data.items.map((n) => (
                    <li key={n._id}>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          if (n.link) navigate(n.link);
                        }}
                        style={{ display: 'flex', gap: 10, width: '100%', textAlign: 'left', padding: '12px 14px', borderBottom: '1px solid var(--c-line-2)', background: n.readAt ? 'transparent' : 'var(--c-surface-2)' }}
                      >
                        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', marginTop: 7, flex: 'none', background: n.readAt ? 'transparent' : 'var(--c-brand-600)' }} />
                        <span className="grow">
                          <span className="strong" style={{ display: 'block', fontSize: 'var(--fs-base)' }}>
                            {n.title}
                            {!n.readAt && <span className="sr-only"> (unread)</span>}
                          </span>
                          {n.body && <span className="small muted" style={{ display: 'block' }}>{n.body}</span>}
                          <span className="small muted">{formatRelative(n.createdAt)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryState>
        </div>
      )}
    </div>
  );
}
