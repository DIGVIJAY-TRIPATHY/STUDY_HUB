import { Link } from 'react-router-dom';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { Icon } from '@/components/ui';

/**
 * Page title block. On mobile the app bar already shows the section name,
 * so breadcrumbs are hidden and the title shrinks.
 */
export function PageHeader({ title, description, breadcrumbs, actions, eyebrow, docTitle }) {
  useDocumentTitle(docTitle ?? (typeof title === 'string' ? title : undefined));
  return (
    <div className="row-between wrap" style={{ alignItems: 'flex-end', marginBottom: 18, gap: 12 }}>
      <div style={{ minWidth: 0 }}>
        {breadcrumbs?.length > 0 && (
          <nav aria-label="Breadcrumb" className="hide-mobile">
            <ol className="row small muted" style={{ listStyle: 'none', padding: 0, gap: 6, marginBottom: 6 }}>
              {breadcrumbs.map((b, i) => (
                <li key={b.label} className="row" style={{ gap: 6 }}>
                  {i > 0 && <Icon name="chevron-right" size={12} />}
                  {b.to ? <Link to={b.to}>{b.label}</Link> : <span aria-current="page">{b.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {eyebrow && <div style={{ marginBottom: 6 }}>{eyebrow}</div>}
        <h1 style={{ fontSize: 'clamp(20px, 2.2vw, 26px)', fontWeight: 700, letterSpacing: '-0.02em' }}>{title}</h1>
        {description && (
          <p className="muted" style={{ marginTop: 4, fontSize: 'var(--fs-base)' }}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="row wrap">{actions}</div>}
    </div>
  );
}
