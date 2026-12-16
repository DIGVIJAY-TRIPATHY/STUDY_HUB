import { Icon } from './Icon';

const TONE = {
  info: { bg: '#EEF4FF', border: '#CCD8FF', fg: '#1D2C7A', icon: 'info' },
  warning: { bg: '#FFF6E6', border: '#F5D7A6', fg: '#5C3600', icon: 'alert' },
  danger: { bg: '#FDEFEF', border: '#F2C4C4', fg: '#7A1A14', icon: 'alert' },
  success: { bg: '#EAF7F0', border: '#BFE5D0', fg: '#0B4F33', icon: 'check' },
  dark: { bg: '#0B1220', border: '#0B1220', fg: '#FFFFFF', icon: 'info' },
};

export function Banner({ tone = 'info', title, children, action, icon, compact = false }) {
  const t = TONE[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: compact ? '10px 12px' : '12px 16px',
        borderRadius: 12,
        background: t.bg,
        border: `1px solid ${t.border}`,
        color: t.fg,
        fontSize: compact ? 'var(--fs-sm)' : 'var(--fs-base)',
        lineHeight: 1.45,
      }}
    >
      <Icon name={icon ?? t.icon} size={compact ? 16 : 20} />
      <div style={{ flex: 1, minWidth: 0 }}>
        {title && <strong>{title} </strong>}
        {children}
      </div>
      {action}
    </div>
  );
}
