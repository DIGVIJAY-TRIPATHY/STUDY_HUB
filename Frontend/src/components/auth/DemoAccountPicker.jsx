import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/http';
import { Avatar, Badge, Modal, QueryState } from '@/components/ui';
import { ROLE_LABEL } from '@/config/constants';

/**
 * DEMO MODE ONLY. Stands in for the Google account chooser.
 * The demo server accepts credentials of the form "demo:<email>".
 */
export function DemoAccountPicker({ open, onClose, onPick, pending }) {
  const accounts = useQuery({
    queryKey: ['demo', 'accounts'],
    queryFn: () => api.get('/auth/demo-accounts'),
    enabled: open,
  });

  return (
    <Modal open={open} onClose={onClose} title="Choose an account" description="Demo mode · stands in for the Google account chooser" size="sm">
      <QueryState query={accounts} rows={3}>
        {(list) => (
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 8 }}>
            {list.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onPick(`demo:${a.email}`)}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', border: '1px solid var(--c-line)', borderRadius: 12, textAlign: 'left' }}
                >
                  <Avatar name={a.fullName} size={36} />
                  <span className="grow">
                    <span className="strong" style={{ display: 'block' }}>
                      {a.fullName}
                    </span>
                    <span className="small muted truncate" style={{ display: 'block' }}>
                      {a.email}
                    </span>
                  </span>
                  <Badge tone={a.role === 'admin' ? 'info' : a.role === 'instructor' ? 'brand' : 'neutral'} dot={false}>
                    {ROLE_LABEL[a.role]}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </Modal>
  );
}
