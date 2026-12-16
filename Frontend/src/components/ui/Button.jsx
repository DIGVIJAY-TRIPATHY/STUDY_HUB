import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Icon } from './Icon';
import styles from './Button.module.css';

function content({ icon, iconRight, loading, children, iconSize }) {
  return (
    <>
      {loading ? (
        <span className={styles.spinner} aria-hidden="true" />
      ) : (
        icon && <Icon name={icon} size={iconSize} />
      )}
      {children}
      {iconRight && <Icon name={iconRight} size={iconSize} />}
    </>
  );
}

function classes({ variant, size, fullWidth, iconOnly, className }) {
  return clsx(
    styles.btn,
    styles[variant],
    size !== 'md' && styles[size],
    fullWidth && styles.full,
    iconOnly && styles.iconOnly,
    className,
  );
}

/**
 * variant: primary | secondary | ghost | quiet | danger | dangerSolid
 * size: sm | md | lg
 */
export const Button = forwardRef(function Button(
  {
    variant = 'secondary',
    size = 'md',
    icon,
    iconRight,
    loading = false,
    fullWidth = false,
    type = 'button',
    className,
    children,
    disabled,
    ...props
  },
  ref,
) {
  const iconSize = size === 'lg' ? 18 : 16;
  return (
    <button
      ref={ref}
      type={type}
      className={classes({ variant, size, fullWidth, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {content({ icon, iconRight, loading, children, iconSize })}
    </button>
  );
});

/** Router link styled as a button. */
export function ButtonLink({
  to,
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  fullWidth,
  className,
  children,
  ...props
}) {
  const iconSize = size === 'lg' ? 18 : 16;
  return (
    <Link to={to} className={classes({ variant, size, fullWidth, className })} {...props}>
      {content({ icon, iconRight, children, iconSize })}
    </Link>
  );
}

/** Icon-only button. `label` is required for screen readers and tooltips. */
export const IconButton = forwardRef(function IconButton(
  { icon, label, variant = 'quiet', size = 'md', badge, className, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={classes({ variant, size, iconOnly: true, className })}
      style={{ position: 'relative' }}
      {...props}
    >
      <Icon name={icon} size={size === 'sm' ? 16 : 20} />
      {badge}
    </button>
  );
});
