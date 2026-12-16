import { useId, useRef, useState } from 'react';
import { Icon } from './Icon';
import { formatBytes } from '@/lib/format';

/**
 * File picker + drag & drop. Validates extension and size before calling onFiles.
 * accept: ['zip','pdf'] (lowercase extensions)
 */
export function Dropzone({ onFiles, onReject, accept = [], maxSizeMb = 50, multiple = true, disabled = false, hint }) {
  const inputRef = useRef(null);
  const id = useId();
  const [over, setOver] = useState(false);

  const handle = (fileList) => {
    const files = Array.from(fileList ?? []);
    const ok = [];
    files.forEach((f) => {
      const ext = f.name.includes('.') ? f.name.split('.').pop().toLowerCase() : '';
      if (accept.length && !accept.includes(ext)) {
        onReject?.(`${f.name}: .${ext || '?'} files aren’t accepted`);
      } else if (f.size > maxSizeMb * 1024 * 1024) {
        onReject?.(`${f.name} is ${formatBytes(f.size)} — the limit is ${maxSizeMb} MB`);
      } else ok.push(f);
    });
    if (ok.length) onFiles(ok);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) handle(e.dataTransfer.files);
      }}
      style={{
        border: `1.5px dashed ${over ? 'var(--c-brand-600)' : '#aeb9cb'}`,
        background: over ? 'var(--c-brand-50)' : 'var(--c-surface-2)',
        borderRadius: 12,
        padding: 18,
        textAlign: 'center',
        color: 'var(--c-muted)',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <Icon name="upload" size={22} style={{ margin: '0 auto' }} />
      <div style={{ marginTop: 6 }}>
        <button
          type="button"
          className="strong"
          style={{ color: 'var(--c-brand-700)' }}
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          aria-describedby={`${id}-hint`}
        >
          Choose files
        </button>{' '}
        <span className="hide-mobile">or drag them here</span>
      </div>
      <div id={`${id}-hint`} className="small" style={{ marginTop: 2 }}>
        {hint ?? `${accept.length ? accept.map((a) => a.toUpperCase()).join(', ') : 'Any file'} · max ${maxSizeMb} MB`}
      </div>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple={multiple}
        accept={accept.map((a) => `.${a}`).join(',')}
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
