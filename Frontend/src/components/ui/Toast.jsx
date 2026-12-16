import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';

const ToastContext = createContext(null);

const TONE = {
  success: { icon: 'check', color: 'var(--c-success)', bg: 'var(--c-success-bg)' },
  error: { icon: 'alert', color: 'var(--c-danger)', bg: 'var(--c-danger-bg)' },
  info: { icon: 'info', color: 'var(--c-brand-700)', bg: 'var(--c-brand-50)' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    (tone, title, description, options = {}) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setToasts((list) => [...list.slice(-3), { id, tone, title, description, action: options.action }]);
      timers.current.set(id, setTimeout(() => dismiss(id), options.duration ?? 5000));
      return id;
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (title, description, o) => push('success', title, description, o),
      error: (title, description, o) => push('error', title, description, o),
      info: (title, description, o) => push('info', title, description, o),
      dismiss,
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        style={{
          position: 'fixed',
          right: 16,
          bottom: 'calc(16px + env(safe-area-inset-bottom))',
          zIndex: 'var(--z-toast)',
          display: 'grid',
          gap: 8,
          width: 'min(380px, calc(100vw - 32px))',
        }}
      >
        {toasts.map((t) => {
          const tone = TONE[t.tone];
          return (
            <div
              key={t.id}
              role={t.tone === 'error' ? 'alert' : 'status'}
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
                background: 'var(--c-surface)',
                border: '1px solid var(--c-line)',
                borderRadius: 12,
                padding: '12px 14px',
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <span style={{ width: 28, height: 28, borderRadius: 8, display: 'grid', placeItems: 'center', background: tone.bg, color: tone.color, flex: 'none' }}>
                <Icon name={tone.icon} size={16} />
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="strong">{t.title}</div>
                {t.description && <div className="small muted">{t.description}</div>}
              </div>
              {t.action && (
                <button
                  type="button"
                  className="strong"
                  style={{ color: 'var(--c-brand-700)', fontSize: 'var(--fs-sm)' }}
                  onClick={() => {
                    t.action.onClick();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
              <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(t.id)} style={{ color: 'var(--c-subtle)' }}>
                <Icon name="x" size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
