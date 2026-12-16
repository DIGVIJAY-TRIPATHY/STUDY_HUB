import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { Icon } from '@/components/ui';

export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div role="status" className="row" style={{ background: 'var(--c-ink)', color: '#fff', padding: '8px 20px', fontSize: 'var(--fs-sm)' }}>
      <Icon name="wifi-off" size={16} />
      You’re offline. Showing saved data — changes will fail until you reconnect.
    </div>
  );
}
