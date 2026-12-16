import { Badge, Banner, Button, Card, ChipGroup, EmptyState, Icon, QueryState, SearchInput, Pagination, useToast } from '@/components/ui';
import { ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAcknowledgeNotice, useNotice, useNotices, useReadAllNotices } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useDebounce } from '@/hooks/useDebounce';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { NOTICE_CATEGORIES } from '@/config/constants';
import { formatBytes, formatDateTime, formatRelative } from '@/lib/format';

const CAT_LABEL = Object.fromEntries(NOTICE_CATEGORIES.map((c) => [c.value, c.label]));

function NoticeReader({ id, onBack }) {
  const q = useNotice(id);
  const ack = useAcknowledgeNotice();
  const toast = useToast();
  return (
    <Card padded>
      <QueryState query={q} rows={5}>
        {(n) => (
          <article className="stack">
            {onBack && (
              <div>
                <Button size="sm" variant="ghost" icon="chevron-left" onClick={onBack} style={{ paddingLeft: 0 }}>
                  All notices
                </Button>
              </div>
            )}
            <div className="row wrap" style={{ gap: 8 }}>
              <Badge dot={false}>{CAT_LABEL[n.category] ?? n.category}</Badge>
              {n.pinned && <Badge tone="info" dot={false}>Pinned</Badge>}
              {n.requiresAck && <Badge tone={n.acknowledgedAt ? 'success' : 'warning'}>{n.acknowledgedAt ? 'Acknowledged' : 'Acknowledgement required'}</Badge>}
            </div>
            <h2 style={{ fontSize: 22 }}>{n.title}</h2>
            <p className="small muted">
              <strong style={{ color: 'var(--c-text)' }}>{n.author?.label}</strong> · {formatDateTime(n.createdAt)} · To: {n.audienceLabel}
            </p>
            <p className="prose" style={{ maxWidth: 680 }}>
              {n.body}
            </p>
            {n.attachments.length > 0 && (
              <div className="row wrap" style={{ gap: 8 }}>
                {n.attachments.map((f) => (
                  <span key={f._id} className="row small" style={{ gap: 6, border: '1px solid var(--c-control)', borderRadius: 999, padding: '6px 12px' }}>
                    <Icon name="file" size={14} /> {f.name} · {formatBytes(f.sizeBytes)}
                  </span>
                ))}
              </div>
            )}
            {n.requiresAck && !n.acknowledgedAt && (
              <Banner
                tone="warning"
                action={
                  <Button
                    variant="primary"
                    icon="check"
                    loading={ack.isPending}
                    onClick={() => ack.mutate(n._id, { onSuccess: () => toast.success('Thanks — acknowledged'), onError: (e) => toast.error('Couldn’t acknowledge', e.message) })}
                  >
                    I have read this
                  </Button>
                }
              >
                Please confirm you have read this notice. Your department can see who hasn’t acknowledged it.
              </Banner>
            )}
          </article>
        )}
      </QueryState>
    </Card>
  );
}

export default function NoticesPage() {
  const isMobile = useIsMobile();
  const toast = useToast();
  const [filter, setFilter] = useUrlState('filter', 'all');
  const [selected, setSelected] = useUrlState('id', '');
  const [search, setSearch] = useUrlState('q', '');
  const [page, setPage] = useUrlState('page', '1');
  const debounced = useDebounce(search, 300);
  const params = {
    unread: filter === 'unread' ? 'true' : undefined,
    category: !['all', 'unread'].includes(filter) ? filter : undefined,
    search: debounced || undefined,
    page: Number(page) || 1,
  };
  const q = useNotices(params);
  const readAll = useReadAllNotices();
  const activeId = selected || (!isMobile ? q.data?.docs[0]?._id : '');

  const list = (
    <Card clip>
      <div style={{ padding: 12, borderBottom: '1px solid var(--c-line-2)' }} className="stack-sm">
        <SearchInput label="Search notices" placeholder="Search notices" value={search} onChange={(e) => setSearch(e.target.value)} />
        <ChipGroup
          label="Filter notices"
          value={filter}
          onChange={setFilter}
          items={[
            { value: 'all', label: 'All', count: q.data?.counts.all },
            { value: 'unread', label: 'Unread', count: q.data?.counts.unread },
            ...NOTICE_CATEGORIES.filter((c) => ['course', 'exam', 'department'].includes(c.value)),
          ]}
        />
      </div>
      <QueryState query={q} rows={5}>
        {(d) =>
          d.docs.length === 0 ? (
            <EmptyState icon="megaphone" title={filter === 'unread' ? 'No unread notices' : 'No notices'} description={filter === 'unread' ? 'You’re all caught up.' : 'Notices from your courses and departments will appear here.'} />
          ) : (
            <>
              {d.docs.map((n) => (
                <ListItem
                  key={n._id}
                  onClick={() => setSelected(n._id)}
                  highlight={n._id === activeId}
                  wrap
                  leading={<span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', flex: 'none', alignSelf: 'flex-start', marginTop: 7, background: n.isRead ? 'transparent' : 'var(--c-brand-600)' }} />}
                  title={
                    <span style={{ fontWeight: n.isRead ? 500 : 650 }}>
                      {n.pinned && <Icon name="pin" size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: '-2px' }} />}
                      {n.title}
                      {!n.isRead && <span className="sr-only"> (unread)</span>}
                    </span>
                  }
                  subtitle={`${n.author?.label} · ${formatRelative(n.createdAt)}`}
                >
                  <div className="row" style={{ gap: 6, marginTop: 6 }}>
                    <Badge dot={false}>{CAT_LABEL[n.category]}</Badge>
                    {n.requiresAck && !n.acknowledgedAt && <Badge tone="warning">Action required</Badge>}
                  </div>
                </ListItem>
              ))}
              <Pagination page={d.page} totalPages={d.totalPages} totalDocs={d.totalDocs} limit={d.limit} onChange={(p) => setPage(String(p))} />
            </>
          )
        }
      </QueryState>
    </Card>
  );

  return (
    <>
      <PageHeader
        title="Notices"
        breadcrumbs={[{ label: 'Academics' }, { label: 'Notices' }]}
        description="From your courses, departments and the exam cell"
        actions={
          <Button
            icon="check"
            disabled={!q.data?.counts.unread}
            loading={readAll.isPending}
            onClick={() => readAll.mutate(undefined, { onSuccess: (r) => toast.success(`Marked ${r.updated} as read`), onError: (e) => toast.error('Couldn’t update', e.message) })}
          >
            Mark all as read
          </Button>
        }
      />
      {isMobile ? (
        activeId ? <NoticeReader id={activeId} onBack={() => setSelected('')} /> : list
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 420px) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
          {list}
          {activeId ? <NoticeReader id={activeId} /> : <Card><EmptyState icon="megaphone" title="Select a notice" /></Card>}
        </div>
      )}
    </>
  );
}
