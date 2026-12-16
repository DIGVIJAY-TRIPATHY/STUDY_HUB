import { Avatar, Badge, Card, DataTable, EmptyState, FilterSelect, Pagination, QueryState, SearchInput } from '@/components/ui';
import { ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuditLog } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useDebounce } from '@/hooks/useDebounce';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { formatDateTime } from '@/lib/format';
import { ROLE_LABEL } from '@/config/constants';

export default function AuditLogPage() {
  const isMobile = useIsMobile();
  const [action, setAction] = useUrlState('action', '');
  const [search, setSearch] = useUrlState('q', '');
  const [page, setPage] = useUrlState('page', '1');
  const debounced = useDebounce(search, 300);
  const q = useAuditLog({ action: action || undefined, search: debounced || undefined, page: Number(page) || 1 });

  return (
    <>
      <PageHeader title="Audit log" breadcrumbs={[{ label: 'Administration' }, { label: 'Audit log' }]} description="Every sensitive change: sign-ins, grades, attendance, roles and settings. Read-only." />
      <div className="row wrap" style={{ marginBottom: 12 }}>
        <SearchInput label="Search audit log" placeholder="Search by person or description" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 'min(320px, 100%)' }} />
        <FilterSelect label="Action" value={action} onChange={(e) => setAction(e.target.value)} options={[{ value: '', label: 'All actions' }, ...(q.data?.actions ?? []).map((a) => ({ value: a, label: a }))]} />
      </div>
      <Card clip>
        <QueryState query={q} rows={10}>
          {(d) =>
            d.docs.length === 0 ? (
              <EmptyState icon="activity" title="No matching entries" />
            ) : (
              <>
                {isMobile ? (
                  d.docs.map((l) => <ListItem key={l._id} wrap title={<span style={{ fontWeight: 500 }}>{l.summary}</span>} subtitle={`${l.actor?.fullName ?? 'System'} · ${formatDateTime(l.createdAt)}`} />)
                ) : (
                  <DataTable
                    caption="Audit log"
                    rows={d.docs}
                    columns={[
                      { key: 'when', header: 'When', nowrap: true, render: (l) => <span className="small num">{formatDateTime(l.createdAt)}</span> },
                      { key: 'who', header: 'Who', render: (l) => (<span className="row"><Avatar name={l.actor?.fullName ?? 'System'} size={26} /><span><span className="small strong" style={{ display: 'block' }}>{l.actor?.fullName ?? 'System'}</span><span className="small muted">{ROLE_LABEL[l.actor?.role] ?? ''}</span></span></span>) },
                      { key: 'action', header: 'Action', render: (l) => <Badge dot={false}>{l.action}</Badge> },
                      { key: 'summary', header: 'Details', render: (l) => <span className="small">{l.summary}</span> },
                      { key: 'ip', header: 'IP', render: (l) => <span className="small muted num">{l.ip ?? '—'}</span> },
                    ]}
                  />
                )}
                <Pagination page={d.page} totalPages={d.totalPages} totalDocs={d.totalDocs} limit={d.limit} onChange={(p) => setPage(String(p))} />
              </>
            )
          }
        </QueryState>
      </Card>
    </>
  );
}
