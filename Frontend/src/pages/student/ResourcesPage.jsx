import { Card, ChipGroup, CourseCode, DataTable, EmptyState, FilterSelect, IconButton, Pagination, QueryState, SearchInput, useToast } from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCourses, useResources, useToggleBookmark } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useDebounce } from '@/hooks/useDebounce';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { formatDate } from '@/lib/format';
import { RESOURCE_META, resourceDetail, useOpenResource } from '@/components/common/resources';

export default function ResourcesPage() {
  const isMobile = useIsMobile();
  const toast = useToast();
  const [scope, setScope] = useUrlState('scope', 'all');
  const [type, setType] = useUrlState('type', '');
  const [courseId, setCourseId] = useUrlState('course', '');
  const [search, setSearch] = useUrlState('q', '');
  const [page, setPage] = useUrlState('page', '1');
  const debounced = useDebounce(search, 300);
  const courses = useCourses();
  const q = useResources({ scope, type: type || undefined, courseId: courseId || undefined, search: debounced || undefined, page: Number(page) || 1 });
  const bookmark = useToggleBookmark();
  const open = useOpenResource();

  const toggleSave = (r) =>
    bookmark.mutate(
      { id: r._id, saved: r.isSaved },
      { onSuccess: () => toast.success(r.isSaved ? 'Removed from saved' : 'Saved'), onError: (e) => toast.error('Couldn’t update', e.message) },
    );

  const actions = (r) => (
    <span className="row" style={{ gap: 2, justifyContent: 'flex-end' }}>
      <IconButton
        icon="bookmark"
        label={r.isSaved ? `Remove ${r.title} from saved` : `Save ${r.title}`}
        size="sm"
        aria-pressed={r.isSaved}
        style={r.isSaved ? { color: 'var(--c-brand-600)' } : undefined}
        onClick={(e) => {
          e.stopPropagation();
          toggleSave(r);
        }}
      />
      <IconButton
        icon={r.isExternal ? 'external' : 'download'}
        label={r.isExternal ? `Open ${r.title}` : `Download ${r.title}`}
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          open(r);
        }}
      />
    </span>
  );

  return (
    <>
      <PageHeader title="Resource library" breadcrumbs={[{ label: 'Academics' }, { label: 'Resources' }]} description="Notes, recordings and papers shared by your instructors" />
      <div className="stack-sm" style={{ marginBottom: 12 }}>
        <div className="row wrap">
          <SearchInput label="Search resources" placeholder="Search titles" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 'min(320px, 100%)' }} />
          <FilterSelect label="Course" value={courseId} onChange={(e) => setCourseId(e.target.value)} options={[{ value: '', label: 'All courses' }, ...(courses.data ?? []).map((c) => ({ value: c._id, label: `${c.code} · ${c.title}` }))]} />
          <FilterSelect label="Type" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: '', label: 'All types' }, ...Object.entries(RESOURCE_META).map(([k, v]) => ({ value: k, label: v.label }))]} />
        </div>
        <ChipGroup
          label="Scope"
          value={scope}
          onChange={setScope}
          items={[
            { value: 'all', label: 'All', count: q.data?.facets.all },
            { value: 'saved', label: 'Saved', count: q.data?.facets.saved },
          ]}
        />
      </div>
      <Card clip>
        <QueryState query={q} rows={6}>
          {(d) =>
            d.docs.length === 0 ? (
              <EmptyState icon="folder" title={scope === 'saved' ? 'Nothing saved yet' : 'No resources found'} description={scope === 'saved' ? 'Use the bookmark icon to keep resources handy.' : 'Try another search or filter.'} />
            ) : (
              <>
                {isMobile ? (
                  d.docs.map((r) => (
                    <ListItem key={r._id} leading={<IconTile icon={RESOURCE_META[r.type].icon} tone={RESOURCE_META[r.type].tone} />} title={r.title} subtitle={`${r.course.code} · ${resourceDetail(r)}`} trailing={actions(r)} />
                  ))
                ) : (
                  <DataTable
                    caption="Resources"
                    rows={d.docs}
                    onRowClick={open}
                    columns={[
                      { key: 'title', header: 'Title', render: (r) => (<span className="row"><IconTile icon={RESOURCE_META[r.type].icon} tone={RESOURCE_META[r.type].tone} size={32} /><span><span className="strong" style={{ display: 'block' }}>{r.title}</span><span className="small muted">{resourceDetail(r)}</span></span></span>) },
                      { key: 'course', header: 'Course', render: (r) => <CourseCode code={r.course.code} /> },
                      { key: 'by', header: 'Shared by', render: (r) => r.uploadedBy?.fullName ?? '—' },
                      { key: 'date', header: 'Added', nowrap: true, render: (r) => formatDate(r.createdAt) },
                      { key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right', render: actions },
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
