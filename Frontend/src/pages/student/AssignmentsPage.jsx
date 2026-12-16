import { useNavigate } from 'react-router-dom';
import { Card, CourseCode, DataTable, EmptyState, FilterSelect, Pagination, QueryState, SearchInput, Tabs, ButtonLink } from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { AssessmentStatus, TYPE_ICON, TYPE_LABEL } from '@/components/common/AssessmentStatus';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAssessmentCounts, useAssessments, useCourses } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useDebounce } from '@/hooks/useDebounce';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { PATHS, toPath } from '@/config/paths';
import { formatDateTime, formatRelative } from '@/lib/format';

const EMPTY = {
  todo: ['You’re all caught up', 'Nothing to do right now. New work from your instructors will appear here.'],
  missing: ['Nothing missing', 'Great — you haven’t missed any deadlines.'],
  submitted: ['Nothing awaiting a grade', 'Work you submit will appear here until it’s graded.'],
  graded: ['No grades released yet', 'Grades appear here once your instructor releases them.'],
  upcoming: ['Nothing scheduled', 'Upcoming quizzes and assignments will appear here before they open.'],
  all: ['No assignments yet', 'Your courses don’t have any assessments yet.'],
};

export default function AssignmentsPage() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [status, setStatus] = useUrlState('status', 'todo');
  const [courseId, setCourseId] = useUrlState('course', '');
  const [search, setSearch] = useUrlState('q', '');
  const [page, setPage] = useUrlState('page', '1');
  const debounced = useDebounce(search, 300);
  const counts = useAssessmentCounts();
  const courses = useCourses();
  const params = { status, courseId: courseId || undefined, search: debounced || undefined, page: Number(page) || 1, limit: 20 };
  const q = useAssessments(params);
  const c = counts.data;
  const open = (a) => navigate(toPath(PATHS.student.assignment, { assessmentId: a._id }));

  const dueCell = (a) => {
    const red = a.myStatus === 'missing' || a.myStatus === 'late_open';
    return (
      <>
        <div className="num">{formatDateTime(a.dueAt)}</div>
        <div className="small" style={{ color: red ? 'var(--c-danger)' : 'var(--c-subtle)' }}>
          {a.myStatus === 'scheduled' ? `opens ${formatRelative(a.opensAt)}` : a.submittedAt ? `submitted ${formatRelative(a.submittedAt)}${a.isLate ? ' · late' : ''}` : formatRelative(a.dueAt)}
        </div>
      </>
    );
  };

  return (
    <>
      <PageHeader title="Assignments" breadcrumbs={[{ label: 'Academics' }, { label: 'Assignments' }]} description="All coursework for this semester · deadlines in IST" />
      <Tabs
        value={status}
        onChange={setStatus}
        label="Assignment status"
        items={[
          { value: 'todo', label: 'To do', count: c?.todo },
          { value: 'missing', label: 'Missing', count: c?.missing },
          { value: 'submitted', label: 'Submitted', count: c?.submitted },
          { value: 'graded', label: 'Graded', count: c?.graded },
          { value: 'upcoming', label: 'Upcoming', count: c?.upcoming },
          { value: 'all', label: 'All', count: c?.all },
        ]}
      />
      <div className="row wrap" style={{ marginBottom: 12 }}>
        <SearchInput label="Search assignments" placeholder="Search assignments" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 'min(320px, 100%)' }} />
        <FilterSelect
          label="Course"
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          options={[{ value: '', label: 'All courses' }, ...(courses.data ?? []).map((x) => ({ value: x._id, label: `${x.code} · ${x.title}` }))]}
        />
      </div>
      <Card clip>
        <QueryState query={q} rows={6}>
          {(data) =>
            data.docs.length === 0 ? (
              <EmptyState
                icon={status === 'missing' ? 'check' : 'clipboard'}
                title={debounced || courseId ? 'No matching assignments' : EMPTY[status][0]}
                description={debounced || courseId ? 'Try clearing the search or course filter.' : EMPTY[status][1]}
                action={status !== 'all' && <ButtonLink to={`${PATHS.student.assignments}?status=all`} size="sm">View all</ButtonLink>}
              />
            ) : (
              <>
                {isMobile ? (
                  data.docs.map((a) => (
                    <ListItem
                      key={a._id}
                      to={toPath(PATHS.student.assignment, { assessmentId: a._id })}
                      leading={<IconTile icon={TYPE_ICON[a.type]} tone={a.myStatus === 'missing' ? 'danger' : 'brand'} />}
                      title={a.title}
                      subtitle={`${a.course.code} · ${formatDateTime(a.dueAt)}`}
                    >
                      <div style={{ marginTop: 6 }}>
                        <AssessmentStatus item={a} />
                      </div>
                    </ListItem>
                  ))
                ) : (
                  <DataTable
                    caption="Assignments"
                    rows={data.docs}
                    onRowClick={open}
                    columns={[
                      { key: 'title', header: 'Assignment', render: (a) => (<><div className="strong">{a.title}</div><div className="small muted">{TYPE_LABEL[a.type]}</div></>) },
                      { key: 'course', header: 'Course', render: (a) => <CourseCode code={a.course.code} /> },
                      { key: 'due', header: 'Due', render: dueCell, nowrap: true },
                      { key: 'marks', header: 'Marks · weight', render: (a) => <span className="num">{a.maxMarks} · {a.weight}%</span>, nowrap: true },
                      { key: 'status', header: 'Status', render: (a) => <AssessmentStatus item={a} /> },
                    ]}
                  />
                )}
                <Pagination page={data.page} totalPages={data.totalPages} totalDocs={data.totalDocs} limit={data.limit} onChange={(p) => setPage(String(p))} />
              </>
            )
          }
        </QueryState>
      </Card>
    </>
  );
}
