import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon';

/**
 * Lightweight dropdown menu.
 *  trigger: (props) => <button {...props}>…</button>
 *  items: [{ label, icon?, onSelect, danger?, disabled? } | 'divider']
 */
export function Menu({ trigger, items, align = 'right', width = 220, header }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector('[role="menuitem"]')?.focus();
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onMenuKey = (e) => {
    const els = [...ref.current.querySelectorAll('[role="menuitem"]:not([disabled])')];
    const i = els.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      els[(i + 1) % els.length]?.focus();
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      els[(i - 1 + els.length) % els.length]?.focus();
    }
  };

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      {trigger({
        'aria-haspopup': 'menu',
        'aria-expanded': open,
        'aria-controls': id,
        onClick: (e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        },
      })}
      {open && (
        // eslint-disable-next-line jsx-a11y/interactive-supports-focus
        <div
          id={id}
          role="menu"
          onKeyDown={onMenuKey}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            [align]: 0,
            width,
            background: 'var(--c-surface)',
            border: '1px solid var(--c-line)',
            borderRadius: 12,
            boxShadow: 'var(--shadow-md)',
            padding: 6,
            zIndex: 'var(--z-dropdown)',
          }}
        >
          {header}
          {items.map((item, i) =>
            item === 'divider' ? (
              <hr key={`d${i}`} style={{ border: 0, borderTop: '1px solid var(--c-line-2)', margin: '6px 0' }} />
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  width: '100%',
                  textAlign: 'left',
                  padding: '9px 10px',
                  borderRadius: 8,
                  fontSize: 'var(--fs-base)',
                  color: item.danger ? 'var(--c-danger)' : 'var(--c-text)',
                  opacity: item.disabled ? 0.5 : 1,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--c-neutral-bg)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                onFocus={(e) => (e.currentTarget.style.background = 'var(--c-neutral-bg)')}
                onBlur={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                {item.icon && <Icon name={item.icon} size={16} />}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
