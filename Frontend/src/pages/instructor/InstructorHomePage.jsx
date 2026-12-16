import { Badge, ButtonLink, Card, CardBody, CardHeader, CourseCode, EmptyState, ProgressBar, QueryState } from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/queries';
import { PATHS, toPath } from '@/config/paths';
import { formatDate, formatLongDate, formatPercent, formatRelative, greeting, pluralize } from '@/lib/format';

export default function InstructorHomePage() {
  const { user } = useAuth();
  const q = useDashboard('instructor');
  const lastName = user.fullName.split(' ').slice(-1)[0];
  const title = user.fullName.startsWith('Prof.') ? `Prof. ${lastName}` : user.fullName.startsWith('Dr.') ? `Dr. ${lastName}` : user.fullName.split(' ')[0];

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${title}`}
        docTitle="Home"
        description={
          q.data
            ? `${formatLongDate(new Date())} · ${pluralize(q.data.today.length, 'class', 'classes')} today · ${pluralize(q.data.gradingQueue.reduce((n, x) => n + x.ungraded, 0), 'submission')} waiting`
            : formatLongDate(new Date())
        }
        actions={
          <>
            <ButtonLink to={PATHS.instructor.announcements} icon="megaphone">Post notice</ButtonLink>
            <ButtonLink to={PATHS.instructor.assessmentNew} variant="primary" icon="plus">New assessment</ButtonLink>
          </>
        }
      />
      <QueryState query={q} rows={6}>
        {(d) => (
          <div className="stack">
            <div className="grid-2">
              <Card>
                <CardHeader title="Today’s classes" actions={<ButtonLink to={PATHS.instructor.attendance} size="sm" variant="ghost" iconRight="chevron-right">Attendance</ButtonLink>} />
                {d.today.length === 0 ? (
                  <EmptyState icon="calendar" title="No classes today" />
                ) : (
                  d.today.map((s) => {
                    const started = Date.now() >= new Date(s.startsAt).getTime();
                    const link = `${PATHS.instructor.attendance}?section=${s.sectionId}&date=${s.date}&start=${s.start}`;
                    return (
                      <ListItem
                        key={`${s.sectionId}-${s.start}`}
                        leading={<span className="small num muted" style={{ width: 44 }}>{s.start}</span>}
                        title={<span className="row" style={{ gap: 8 }}><CourseCode code={s.course.code} /><span className="truncate">{s.course.title} · Sec {s.sectionName}</span></span>}
                        subtitle={`${s.type} · ${s.room} · ${s.studentCount} students`}
                        trailing={
                          s.attendanceTaken ? (
                            <Badge tone="success">Taken · {s.presentCount}/{s.studentCount}</Badge>
                          ) : started ? (
                            <ButtonLink to={link} size="sm" variant="primary">Take attendance</ButtonLink>
                          ) : (
                            <Badge>{formatRelative(s.startsAt)}</Badge>
                          )
                        }
                      />
                    );
                  })
                )}
              </Card>
              <Card>
                <CardHeader title="Grading queue" actions={<ButtonLink to={PATHS.instructor.grading} size="sm" variant="ghost" iconRight="chevron-right">Open queue</ButtonLink>} />
                {d.gradingQueue.length === 0 ? (
                  <EmptyState title="Nothing to grade" description="New submissions will appear here." />
                ) : (
                  d.gradingQueue.map((g) => (
                    <ListItem
                      key={g.assessmentId}
                      to={toPath(PATHS.instructor.gradingWorkspace, { assessmentId: g.assessmentId })}
                      leading={<IconTile icon={g.ungraded ? 'clipboard' : 'check'} tone={g.ungraded ? 'warning' : 'success'} />}
                      title={g.title}
                      subtitle={g.ungraded ? `${g.course.code} · ${g.ungraded} to grade${g.late ? ` · ${g.late} late` : ''}${g.oldestSubmittedAt ? ` · oldest ${formatRelative(g.oldestSubmittedAt)}` : ''}` : `${g.course.code} · fully graded · not released`}
                      trailing={<Badge tone={g.ungraded ? 'warning' : 'info'} dot={false}>{g.ungraded ? 'Grade' : 'Release'}</Badge>}
                    />
                  ))
                )}
              </Card>
            </div>
            <div className="grid-3">
              <Card>
                <CardHeader title="Students needing attention" subtitle="Visible to course staff only" />
                <ListItem to={`${PATHS.instructor.students}?flag=low_attendance`} leading={<IconTile icon="calendar" tone="danger" />} title={`${d.attention.lowAttendance} below ${d.attention.minAttendancePercent}% attendance`} subtitle="Across your classes" />
                <ListItem to={`${PATHS.instructor.students}?flag=attention`} leading={<IconTile icon="clipboard" tone="warning" />} title={`${d.attention.missingWork} with missing work`} subtitle="Closed assessments not submitted" />
              </Card>
              <Card>
                <CardHeader title="Upcoming" subtitle="Academic calendar" />
                <CardBody>
                  {d.upcoming.length === 0 ? (
                    <p className="small muted">No upcoming events.</p>
                  ) : (
                    d.upcoming.map((e) => (
                      <div key={e._id} className="row-between small" style={{ padding: '6px 0', gap: 12 }}>
                        <span className="muted">{e.title}</span>
                        <strong className="num" style={{ whiteSpace: 'nowrap' }}>{formatDate(e.startsOn)}</strong>
                      </div>
                    ))
                  )}
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="My classes" />
                {d.classes.map((c) => (
                  <ListItem
                    key={c.sectionId}
                    to={`${PATHS.instructor.gradebook}?section=${c.sectionId}`}
                    title={<span className="row" style={{ gap: 8 }}><CourseCode code={c.course.code} /><span className="truncate">Sec {c.name}</span></span>}
                    subtitle={`${c.studentCount} students · avg ${formatPercent(c.averagePercent)} · attendance this week ${formatPercent(c.attendance)}`}
                  >
                    <div style={{ marginTop: 6 }}>
                      <ProgressBar value={c.averagePercent ?? 0} label={`${c.course.code} average`} />
                    </div>
                  </ListItem>
                ))}
              </Card>
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}
