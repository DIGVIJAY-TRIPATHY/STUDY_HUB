import { useMemo, useState } from 'react';
import { Badge, ButtonLink, Card, CourseCode, EmptyState, Icon, ProgressBar, QueryState, SearchInput } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCourses, useAppConfig } from '@/queries';
import { PATHS, toPath } from '@/config/paths';
import { formatPercent } from '@/lib/format';

export default function CoursesPage() {
  const q = useCourses();
  const config = useAppConfig();
  const [search, setSearch] = useState('');
  const courses = useMemo(
    () => (q.data ?? []).filter((c) => `${c.code} ${c.title}`.toLowerCase().includes(search.trim().toLowerCase())),
    [q.data, search],
  );
  const credits = (q.data ?? []).reduce((n, c) => n + c.credits, 0);

  return (
    <>
      <PageHeader
        title="Courses"
        breadcrumbs={[{ label: 'Academics' }, { label: 'Courses' }]}
        description={q.data ? `${config.data?.term?.name ?? 'Current semester'} · ${q.data.length} courses · ${credits} credits` : undefined}
        actions={<SearchInput label="Filter courses" placeholder="Filter courses" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 260 }} />}
      />
      <QueryState query={q} rows={5}>
        {() =>
          courses.length === 0 ? (
            <Card>
              <EmptyState
                icon="book"
                title={search ? `No courses match “${search}”` : 'You’re not enrolled in any courses yet'}
                description={search ? 'Try a different code or title.' : 'Enrolment is managed by your department office. Contact them if this looks wrong.'}
              />
            </Card>
          ) : (
            <div className="grid-3">
              {courses.map((c) => (
                <Card key={c._id} padded className="stack-sm">
                  <div className="row-between">
                    <CourseCode code={c.code} />
                    <span className="small muted">
                      {c.credits} credits · Sec {c.section.name}
                    </span>
                  </div>
                  <div>
                    <h2 style={{ fontSize: 'var(--fs-md)', fontWeight: 650, marginTop: 6 }}>{c.title}</h2>
                    <div className="small muted">{c.instructors.map((i) => i.fullName).join(', ') || 'Instructor to be assigned'}</div>
                  </div>
                  <div className="row-between small" style={{ marginTop: 6 }}>
                    <span className="muted">Syllabus covered</span>
                    <strong className="num">
                      {c.progress.completed} / {c.progress.total} lessons
                    </strong>
                  </div>
                  <ProgressBar value={c.progress.completed} max={c.progress.total || 1} label={`${c.code} syllabus progress`} />
                  <div className="row-between wrap" style={{ marginTop: 6 }}>
                    {c.attendance?.percent !== null && c.attendance ? (
                      <Badge tone={c.attendance.belowMinimum ? 'danger' : 'success'}>Attendance {formatPercent(c.attendance.percent)}</Badge>
                    ) : (
                      <Badge>No classes yet</Badge>
                    )}
                    {c.nextSession && (
                      <span className="small muted row" style={{ gap: 4 }}>
                        <Icon name="clock" size={14} /> {c.nextSession.dayLabel} {c.nextSession.start} · {c.nextSession.room}
                      </span>
                    )}
                  </div>
                  <ButtonLink to={toPath(PATHS.student.course, { courseId: c._id })} fullWidth style={{ marginTop: 8 }}>
                    Open course
                  </ButtonLink>
                </Card>
              ))}
            </div>
          )
        }
      </QueryState>
    </>
  );
}
