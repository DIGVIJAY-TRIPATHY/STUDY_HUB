import { useIsMobile } from '@/hooks/useMediaQuery';

/** On mobile, pins primary actions above the tab bar so they are never hidden. */
export function StickyActions({ children }) {
  const isMobile = useIsMobile();
  if (!isMobile) return <div className="row" style={{ gap: 10 }}>{children}</div>;
  return (
    <>
      <div style={{ height: 72 }} aria-hidden="true" />
      <div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 'calc(var(--tabbar-h) + env(safe-area-inset-bottom))',
          zIndex: 'var(--z-sticky)',
          display: 'flex',
          gap: 10,
          padding: '10px 14px',
          background: 'var(--c-surface)',
          borderTop: '1px solid var(--c-line)',
          boxShadow: '0 -6px 16px rgba(15,23,42,.06)',
        }}
      >
        {children}
      </div>
    </>
  );
}
