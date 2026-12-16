import { Avatar, Badge, Card, ChipGroup, DataTable, EmptyState, FilterSelect, Icon, Pagination, ProgressBar, QueryState, SearchInput, Spinner, Button } from '@/components/ui';
import { ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { SectionPicker } from '@/components/common/SectionPicker';
import { useMySections, useStudents } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useDebounce } from '@/hooks/useDebounce';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { attendanceTone } from '@/lib/academic';
import { formatPercent, formatRelative } from '@/lib/format';

export default function StudentsPage() {
  const isMobile = useIsMobile();
  const sections = useMySections();
  const [sectionId, setSectionId] = useUrlState('section', '');
  const [flag, setFlag] = useUrlState('flag', 'all');
  const [search, setSearch] = useUrlState('q', '');
  const [sort, setSort] = useUrlState('sort', 'rollNo');
  const [page, setPage] = useUrlState('page', '1');
  const debounced = useDebounce(search, 300);
  const active = sections.data?.find((s) => s._id === sectionId) ?? sections.data?.[0];
  const q = useStudents({ sectionId: active?._id, flag: flag === 'all' ? undefined : flag, search: debounced || undefined, sort, page: Number(page) || 1 });

  const selectedEmails = (q.data?.docs ?? []).map((s) => s.email).join(',');

  return (
    <>
      <PageHeader
        title="Students"
        breadcrumbs={[{ label: 'Teaching' }, { label: 'Students' }]}
        description={active ? `${active.course.code} ${active.course.title} · Section ${active.name} · ${active.studentCount} students` : undefined}
        actions={
          q.data?.docs.length > 0 && (
            <Button icon="mail" onClick={() => window.open(`mailto:?bcc=${encodeURIComponent(selectedEmails)}&subject=${encodeURIComponent(`[${active.course.code}] `)}`, '_self')}>
              Email this list
            </Button>
          )
        }
      />
      {sections.isPending ? (
        <Spinner />
      ) : !active ? (
        <Card><EmptyState icon="users" title="No classes this semester" /></Card>
      ) : (
        <div className="stack">
          <div className="row wrap">
            <SectionPicker sections={sections.data} value={active._id} onChange={setSectionId} />
            <SearchInput label="Search students" placeholder="Name or roll number" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 'min(280px, 100%)' }} />
            <FilterSelect label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} options={[{ value: 'rollNo', label: 'Sort: Roll number' }, { value: 'attendance', label: 'Sort: Lowest attendance' }, { value: 'internal', label: 'Sort: Lowest internal' }]} />
          </div>
          <ChipGroup
            label="Filter"
            value={flag}
            onChange={setFlag}
            items={[
              { value: 'all', label: 'All' },
              { value: 'attention', label: 'Needs attention', count: q.data?.attentionCount },
              { value: 'low_attendance', label: `Below ${q.data?.minAttendancePercent ?? 75}%`, count: q.data?.lowAttendanceCount },
            ]}
          />
          <Card clip>
            <QueryState query={q} rows={8}>
              {(d) =>
                d.docs.length === 0 ? (
                  <EmptyState icon="users" title="No students match" description="Try clearing the search or filter." />
                ) : (
                  <>
                    {isMobile ? (
                      d.docs.map((s) => (
                        <ListItem key={s._id} leading={<Avatar name={s.fullName} src={s.avatar} size={36} />} title={s.fullName} subtitle={`${s.rollNo} · attendance ${formatPercent(s.attendancePercent)} · internal ${formatPercent(s.internalPercent)}`}>
                          {s.flags.length > 0 && <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>{s.flags.map((f) => <Badge key={f} tone="warning">{f}</Badge>)}</div>}
                        </ListItem>
                      ))
                    ) : (
                      <DataTable
                        caption="Students"
                        rows={d.docs}
                        columns={[
                          { key: 'name', header: 'Student', render: (s) => (<span className="row"><Avatar name={s.fullName} src={s.avatar} size={30} /><span><span className="strong" style={{ display: 'block' }}>{s.fullName}</span><span className="small muted">Roll {s.rollNo}</span></span></span>) },
                          { key: 'att', header: 'Attendance', render: (s) => (<span className="row" style={{ gap: 8 }}><span style={{ width: 70 }}><ProgressBar value={s.attendancePercent ?? 0} tone={attendanceTone(s.attendancePercent, d.minAttendancePercent)} threshold={d.minAttendancePercent} height={5} label={`${s.fullName} attendance`} /></span><span className="num small">{formatPercent(s.attendancePercent)}</span></span>) },
                          { key: 'int', header: 'Internal', align: 'right', render: (s) => <span className="num">{formatPercent(s.internalPercent)}</span> },
                          { key: 'sub', header: 'Submitted', align: 'right', render: (s) => <span className="num">{s.submitted}/{s.totalAssessments}</span> },
                          { key: 'last', header: 'Last active', render: (s) => <span className="small muted">{s.lastActiveAt ? formatRelative(s.lastActiveAt) : 'Never'}</span> },
                          { key: 'flags', header: 'Flags (reason)', render: (s) => (s.flags.length ? <span className="row wrap" style={{ gap: 4 }}>{s.flags.map((f) => <Badge key={f} tone="warning">{f}</Badge>)}</span> : <span className="muted">—</span>) },
                          { key: 'mail', header: <span className="sr-only">Email</span>, align: 'right', render: (s) => <a href={`mailto:${s.email}`} aria-label={`Email ${s.fullName}`} style={{ color: 'var(--c-text-2)' }}><Icon name="mail" size={16} /></a> },
                        ]}
                      />
                    )}
                    <Pagination page={d.page} totalPages={d.totalPages} totalDocs={d.totalDocs} limit={d.limit} onChange={(p) => setPage(String(p))} />
                  </>
                )
              }
            </QueryState>
          </Card>
          <p className="small muted row" style={{ gap: 6 }}>
            <Icon name="lock" size={14} /> Visible only to staff assigned to this class. Access is recorded in the audit log.
          </p>
        </div>
      )}
    </>
  );
}
