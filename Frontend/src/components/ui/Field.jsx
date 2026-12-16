import { forwardRef, useId } from 'react';
import clsx from 'clsx';
import { Icon } from './Icon';
import styles from './Field.module.css';

function FieldShell({ id, label, optional, hint, error, children, className }) {
  return (
    <div className={clsx(styles.field, className)}>
      {label && (
        <label htmlFor={id} className={styles.label}>
          {label} {optional && <span className={styles.optional}>(optional)</span>}
        </label>
      )}
      {children}
      {error ? (
        <span id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${id}-hint`} className={styles.hint}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

function describedBy(id, error, hint) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

export const TextField = forwardRef(function TextField(
  { label, optional, hint, error, className, id: idProp, ...props },
  ref,
) {
  const autoId = useId();
  const id = idProp ?? autoId;
  return (
    <FieldShell id={id} label={label} optional={optional} hint={hint} error={error} className={className}>
      <input
        ref={ref}
        id={id}
        className={clsx(styles.control, error && styles.invalid)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      />
    </FieldShell>
  );
});

export const TextArea = forwardRef(function TextArea(
  { label, optional, hint, error, className, id: idProp, ...props },
  ref,
) {
  const autoId = useId();
  const id = idProp ?? autoId;
  return (
    <FieldShell id={id} label={label} optional={optional} hint={hint} error={error} className={className}>
      <textarea
        ref={ref}
        id={id}
        className={clsx(styles.control, error && styles.invalid)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      />
    </FieldShell>
  );
});

/** options: [{ value, label }] */
export const SelectField = forwardRef(function SelectField(
  { label, optional, hint, error, options, placeholder, className, id: idProp, ...props },
  ref,
) {
  const autoId = useId();
  const id = idProp ?? autoId;
  return (
    <FieldShell id={id} label={label} optional={optional} hint={hint} error={error} className={className}>
      <select
        ref={ref}
        id={id}
        className={clsx(styles.control, error && styles.invalid)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
});

/** Compact select without a visible label (filters). `label` is still required for a11y. */
export function FilterSelect({ label, options, className, ...props }) {
  return (
    <select aria-label={label} className={clsx(styles.control, className)} style={{ width: 'auto', minWidth: 150, height: 36 }} {...props}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function SearchInput({ label = 'Search', className, style, ...props }) {
  return (
    <div className={clsx(styles.search, className)} style={style}>
      <Icon name="search" size={16} className={styles.searchIcon} />
      <input type="search" aria-label={label} className={styles.control} style={{ height: 38 }} {...props} />
    </div>
  );
}

export function Checkbox({ label, className, ...props }) {
  return (
    <label className={clsx(styles.check, className)}>
      <input type="checkbox" {...props} />
      <span>{label}</span>
    </label>
  );
}

/** Accessible on/off switch. */
export function Switch({ label, description, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className={styles.switchRow}>
      <div>
        <div id={`${id}-l`} className="strong" style={{ fontSize: 'var(--fs-base)' }}>
          {label}
        </div>
        {description && (
          <div id={`${id}-d`} className="small muted">
            {description}
          </div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        aria-describedby={description ? `${id}-d` : undefined}
        className={styles.switch}
        onClick={() => onChange(!checked)}
        disabled={disabled}
      />
    </div>
  );
}
