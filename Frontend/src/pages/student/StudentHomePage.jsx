import { Banner, ButtonLink, Card, CardBody, CardHeader, CourseCode, EmptyState, Icon, ProgressBar, QueryState, Badge } from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { AssessmentStatus, TYPE_ICON } from '@/components/common/AssessmentStatus';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuth } from '@/context/AuthContext';
import { useAppConfig, useDashboard } from '@/queries';
import { PATHS, toPath } from '@/config/paths';
import { formatDateTime, formatLongDate, formatMarks, formatRelative, greeting, formatPercent } from '@/lib/format';
import { attendanceTone } from '@/lib/academic';

function SessionBadge({ s }) {
  if (s.myAttendance === 'present') return <Badge tone="success">Present</Badge>;
  if (s.myAttendance === 'absent') return <Badge tone="danger">Absent</Badge>;
  const now = Date.now();
  const start = new Date(s.startsAt).getTime();
  const end = new Date(s.endsAt).getTime();
  if (now >= start && now <= end) return <Badge tone="brand">Now</Badge>;
  if (start > now && start - now < 60 * 60_000) return <Badge tone="brand">{formatRelative(s.startsAt)}</Badge>;
  if (end < now) return <Badge tone="neutral">Ended</Badge>;
  return <Badge tone="neutral">Upcoming</Badge>;
}

export default function StudentHomePage() {
  const { user } = useAuth();
  const config = useAppConfig();
  const q = useDashboard('student');
  const firstName = user.fullName.split(' ')[0];
  const term = config.data?.term;

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        docTitle="Home"
        description={`${formatLongDate(new Date())}${term ? ` · Week ${term.week} of ${term.totalWeeks}` : ''}`}
        actions={
          <>
            <ButtonLink to={PATHS.student.assignments} icon="clipboard">
              Assignments
            </ButtonLink>
            <ButtonLink to={PATHS.student.timetable} variant="primary" icon="calendar">
              Timetable
            </ButtonLink>
          </>
        }
      />
      <QueryState query={q} rows={6}>
        {(d) => (
          <div className="stack">
            {d.attendanceAlerts.map((a) => (
              <Banner
                key={a.course._id}
                tone="warning"
                title={`Attendance below ${d.minAttendancePercent}% in ${a.course.code} ${a.course.title} (${formatPercent(a.percent)}).`}
                action={
                  <ButtonLink to={PATHS.student.timetable} size="sm">
                    See attendance
                  </ButtonLink>
                }
              >
                Attend the next {a.needed} {a.needed === 1 ? 'class' : 'classes'} to stay eligible for the end-semester exam.
              </Banner>
            ))}

            <div className="grid-3">
              <Card>
                <CardHeader title="Today" actions={<ButtonLink to={PATHS.student.timetable} size="sm" variant="ghost" iconRight="chevron-right">Week</ButtonLink>} />
                {d.today.length === 0 ? (
                  <EmptyState icon="calendar" title="No classes today" description="Enjoy the break — or catch up on coursework." />
                ) : (
                  d.today.map((s) => (
                    <ListItem
                      key={`${s.sectionId}-${s.start}`}
                      highlight={Date.now() >= new Date(s.startsAt) && Date.now() <= new Date(s.endsAt)}
                      leading={
                        <span className="small num muted" style={{ width: 44, lineHeight: 1.3 }}>
                          {s.start}
                          <br />
                          {s.end}
                        </span>
                      }
                      title={
                        <span className="row" style={{ gap: 8 }}>
                          <CourseCode code={s.course.code} />
                          <span className="truncate">{s.course.title}</span>
                        </span>
                      }
                      subtitle={`${s.type} · ${s.room}`}
                      trailing={<SessionBadge s={s} />}
                    />
                  ))
                )}
              </Card>

              <Card>
                <CardHeader title="Due soon" actions={<ButtonLink to={PATHS.student.assignments} size="sm" variant="ghost" iconRight="chevron-right">All</ButtonLink>} />
                {d.dueSoon.length === 0 ? (
                  <EmptyState title="You’re all caught up" description="Nothing due in the coming days." />
                ) : (
                  d.dueSoon.map((a) => (
                    <ListItem
                      key={a._id}
                      to={toPath(PATHS.student.assignment, { assessmentId: a._id })}
                      leading={<IconTile icon={TYPE_ICON[a.type]} tone={a.myStatus === 'late_open' ? 'danger' : a.myStatus === 'draft' ? 'brand' : 'warning'} />}
                      title={a.title}
                      subtitle={`${a.course.code} · ${a.myStatus === 'scheduled' ? `opens ${formatDateTime(a.opensAt)}` : formatDateTime(a.dueAt)}`}
                      trailing={a.myStatus === 'scheduled' ? <Badge tone="info" dot={false}>Scheduled</Badge> : <Badge tone={a.myStatus === 'late_open' ? 'danger' : 'neutral'} dot={false}>{a.myStatus === 'late_open' ? 'Late' : formatRelative(a.dueAt)}</Badge>}
                    />
                  ))
                )}
                {d.recentGraded.map((a) => (
                  <ListItem
                    key={a._id}
                    to={toPath(PATHS.student.assignment, { assessmentId: a._id })}
                    leading={<IconTile icon="check" tone="success" />}
                    title={a.title}
                    subtitle={`${a.course.code} · Graded ${formatMarks(a.myScore, a.maxMarks)}`}
                    trailing={<AssessmentStatus item={a} />}
                  />
                ))}
              </Card>

              <div className="stack">
                <Card>
                  <CardHeader title="This semester" />
                  <CardBody className="stack-sm">
                    <div className="row-between small">
                      <span className="muted">Overall attendance</span>
                      <strong className="num">{formatPercent(d.standing.attendancePercent)}</strong>
                    </div>
                    <ProgressBar value={d.standing.attendancePercent ?? 0} tone={attendanceTone(d.standing.attendancePercent, d.minAttendancePercent)} threshold={d.minAttendancePercent} label="Overall attendance" />
                    <div className="row-between small" style={{ marginTop: 8 }}>
                      <span className="muted">Internal score on released work</span>
                      <strong className="num">{d.standing.internalReleasedMax ? formatPercent((d.standing.internalEarned / d.standing.internalReleasedMax) * 100) : '—'}</strong>
                    </div>
                    <ProgressBar value={d.standing.internalEarned} max={d.standing.internalReleasedMax || 1} label="Internal score on released work" />
                    <div className="row-between small" style={{ marginTop: 8 }}>
                      <span className="muted">Coursework submitted</span>
                      <strong className="num">{formatMarks(d.standing.submitted, d.standing.totalDue)}</strong>
                    </div>
                    <ProgressBar value={d.standing.submitted} max={d.standing.totalDue || 1} label="Coursework submitted" />
                  </CardBody>
                </Card>
                <Card>
                  <CardHeader title="Announcements" actions={<ButtonLink to={PATHS.student.notices} size="sm" variant="ghost" iconRight="chevron-right">All</ButtonLink>} />
                  {d.announcements.length === 0 ? (
                    <EmptyState icon="megaphone" title="No announcements" />
                  ) : (
                    d.announcements.map((n) => (
                      <ListItem
                        key={n._id}
                        to={`${PATHS.student.notices}?id=${n._id}`}
                        wrap
                        leading={<span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: n.isRead ? 'transparent' : 'var(--c-brand-600)', flex: 'none' }} />}
                        title={n.title}
                        subtitle={`${n.author} · ${formatRelative(n.createdAt)}${n.requiresAck ? ' · Action required' : ''}`}
                      />
                    ))
                  )}
                </Card>
              </div>
            </div>

            {d.continueLearning.length > 0 && (
              <Card>
                <CardHeader title="Continue learning" actions={<ButtonLink to={PATHS.student.courses} size="sm" variant="ghost" iconRight="chevron-right">All courses</ButtonLink>} />
                <div className="grid-3" style={{ gap: 0 }}>
                  {d.continueLearning.map((c) => (
                    <ListItem
                      key={c.course._id}
                      to={toPath(PATHS.student.course, { courseId: c.course._id })}
                      leading={<IconTile icon={c.lesson?.type === 'video' ? 'play' : 'file'} tone="brand" />}
                      title={c.lesson?.title ?? 'Course complete'}
                      subtitle={`${c.course.code} · ${c.lesson ? `${c.lesson.type} · ${c.lesson.durationMin} min` : 'All lessons done'}`}
                      trailing={<Icon name="chevron-right" size={16} style={{ color: 'var(--c-subtle)' }} />}
                    />
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}
      </QueryState>
    </>
  );
}
