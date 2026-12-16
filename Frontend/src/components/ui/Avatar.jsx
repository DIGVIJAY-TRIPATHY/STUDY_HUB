const COLORS = ['#3349D6', '#0E7A6E', '#A35B00', '#B42361', '#6D3FD1', '#0B6BA8', '#4B5563'];

export function initials(name = '') {
  const clean = name.replace(/^(Prof\.|Dr\.|Mr\.|Ms\.|Mrs\.)\s*/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return ((parts[0][0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function colorFor(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function Avatar({ name, src, size = 32 }) {
  const style = {
    width: size,
    height: size,
    borderRadius: '50%',
    flex: 'none',
    display: 'inline-grid',
    placeItems: 'center',
    fontSize: Math.round(size * 0.38),
    fontWeight: 700,
    color: '#fff',
    background: colorFor(name),
    overflow: 'hidden',
  };
  if (src) {
    return <img src={src} alt="" width={size} height={size} style={style} referrerPolicy="no-referrer" />;
  }
  return (
    <span style={style} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
