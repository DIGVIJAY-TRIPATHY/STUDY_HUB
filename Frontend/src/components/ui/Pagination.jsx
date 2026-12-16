import { IconButton } from './Button';

/** Works with mongoose-aggregate-paginate-v2 style payloads. */
export function Pagination({ page, totalPages, totalDocs, limit, onChange }) {
  if (!totalDocs) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, totalDocs);
  return (
    <nav className="row-between" aria-label="Pagination" style={{ padding: '10px 14px', borderTop: '1px solid var(--c-line-2)' }}>
      <span className="small muted num">
        {from}–{to} of {totalDocs.toLocaleString('en-IN')}
      </span>
      <div className="row" style={{ gap: 6 }}>
        <IconButton icon="chevron-left" label="Previous page" variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)} />
        <span className="small num" aria-current="page">
          {page} / {Math.max(totalPages, 1)}
        </span>
        <IconButton icon="chevron-right" label="Next page" variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)} />
      </div>
    </nav>
  );
}
