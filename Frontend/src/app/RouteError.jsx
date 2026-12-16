import { useRouteError } from 'react-router-dom';
import { Button, ErrorState } from '@/components/ui';

/** Router-level error element: failed lazy chunk loads, render errors in a route. */
export function RouteError() {
  const error = useRouteError();
  const chunkFailed = /dynamically imported module|Loading chunk|Failed to fetch/i.test(String(error?.message ?? ''));
  if (import.meta.env.DEV) console.error('[RouteError]', error);
  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div>
        <ErrorState
          title={chunkFailed ? 'A new version is available' : 'Something went wrong'}
          error={{ message: chunkFailed ? 'Reload to get the latest version of StudyHub.' : 'An unexpected error occurred.' }}
        />
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Button variant="primary" icon="refresh" onClick={() => window.location.reload()}>
            Reload
          </Button>
        </div>
      </div>
    </div>
  );
}
