import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { Spinner } from '@/components/ui';
import { OfflineBanner } from '@/components/feedback/OfflineBanner';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileAppBar, MobileTabBar } from './MobileBars';
import styles from './AppShell.module.css';

/** Authenticated layout: sidebar + topbar (≥768px) or app bar + tab bar (<768px). */
export function AppShell() {
  const isMobile = useIsMobile();
  return (
    <div className={styles.shell}>
      <a href="#main" className="sr-only">
        Skip to content
      </a>
      {!isMobile && <Sidebar />}
      <div className={styles.main}>
        {isMobile ? <MobileAppBar /> : <Topbar />}
        <OfflineBanner />
        <main id="main" className={styles.content} tabIndex={-1}>
          <ErrorBoundary>
            <Suspense fallback={<Spinner />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
      {isMobile && <MobileTabBar />}
    </div>
  );
}
