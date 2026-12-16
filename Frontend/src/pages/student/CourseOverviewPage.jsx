import { useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Avatar, Badge, Button, ButtonLink, Card, CardBody, CardHeader, CourseCode, EmptyState, Icon, ProgressBar, QueryState, Tabs, useToast,
} from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { AssessmentStatus, TYPE_ICON } from '@/components/common/AssessmentStatus';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCourse, useLessonProgress } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { PATHS, toPath } from '@/config/paths';
import { formatDate, formatDateTime, formatMarks, formatPercent } from '@/lib/format';
import { attendanceTone } from '@/lib/academic';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LESSON_ICON = { video: 'play', reading: 'book', pdf: 'file' };

function ModuleList({ course }) {
  const toast = useToast();
  const progress = useLessonProgress(course._id);
  const firstOpen = course.modules.find((m) => m.lessons.some((l) => l._id === course.resume?._id))?._id ?? course.modules[0]?._id;
  const [open, setOpen] = useState(() => new Set(firstOpen ? [firstOpen] : []));
  const toggle = (id) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  if (course.modules.length === 0) return <EmptyState icon="book" title="No modules yet" description="Your instructor hasn’t published course content yet." />;

  return course.modules.map((m) => {
    const done = m.lessons.filter((l) => l.completed).length;
    const isOpen = open.has(m._id) && !m.locked;
    return (
      <div key={m._id} style={{ borderBottom: '1px solid var(--c-line-2)' }}>
        <button
          type="button"
          onClick={() => !m.locked && toggle(m._id)}
          aria-expanded={isOpen}
          disabled={m.locked}
          className="row"
          style={{ width: '100%', padding: '14px 20px', textAlign: 'left' }}
        >
          <IconTile tone={m.locked ? 'neutral' : done === m.lessons.length ? 'success' : done ? 'brand' : 'neutral'}>
            <span style={{ fontWeight: 700, fontSize: 13 }}>{String(m.order).padStart(2, '0')}</span>
          </IconTile>
          <span className="grow">
            <span className="strong" style={{ display: 'block' }}>{m.title}</span>
            <span className="small muted">
              {done} of {m.lessons.length} lessons · {m.lessons.reduce((n, l) => n + l.durationMin, 0)} min
            </span>
          </span>
          <span className="hide-mobile" style={{ width: 140 }}>
            <ProgressBar value={done} max={m.lessons.length || 1} tone={done === m.lessons.length ? 'success' : 'brand'} label={`${m.title} progress`} />
          </span>
          {m.locked ? (
            <Badge>Opens {formatDate(m.unlockAt)}</Badge>
          ) : done === m.lessons.length ? (
            <Badge tone="success">Completed</Badge>
          ) : done ? (
            <Badge tone="brand">In progress</Badge>
          ) : null}
          {!m.locked && <Icon name="chevron-down" size={16} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />}
        </button>
        {isOpen && (
          <ul style={{ listStyle: 'none', padding: 0, background: 'var(--c-surface-2)' }}>
            {m.lessons.map((l) => {
              const pending = progress.isPending && progress.variables?.lessonId === l._id;
              return (
                <li key={l._id} className="row" style={{ padding: '10px 20px 10px 68px', borderTop: '1px solid var(--c-line-2)' }}>
                  <input
                    type="checkbox"
                    aria-label={`Mark “${l.title}” as ${l.completed ? 'not completed' : 'completed'}`}
                    checked={l.completed}
                    disabled={pending}
                    onChange={() =>
                      progress.mutate(
                        { lessonId: l._id, completed: !l.completed },
                        { onError: (e) => toast.error('Couldn’t update progress', e.message) },
                      )
                    }
                    style={{ width: 18, height: 18, accentColor: 'var(--c-brand-600)' }}
                  />
                  <Icon name={LESSON_ICON[l.type] ?? 'file'} size={16} style={{ color: 'var(--c-subtle)' }} />
                  <span className="grow">
                    <span style={{ display: 'block', fontWeight: 500 }}>{l.title}</span>
                    <span className="small muted" style={{ textTransform: 'capitalize' }}>
                      {l.type} · {l.durationMin} min
                    </span>
                  </span>
                  {course.resume?._id === l._id && <Badge tone="brand" dot={false}>Up next</Badge>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  });
}

export default function CourseOverviewPage() {
  const { courseId } = useParams();
  const q = useCourse(courseId);
  const [tab, setTab] = useUrlState('tab', 'modules');

  return (
    <QueryState query={q} rows={6}>
      {(c) => {
        const s = c.standing;
        return (
          <>
            <PageHeader
              title={c.title}
              breadcrumbs={[{ label: 'Courses', to: PATHS.student.courses }, { label: `${c.code} ${c.title}` }]}
              eyebrow={
                <span className="row" style={{ gap: 8 }}>
                  <CourseCode code={c.code} />
                  <span className="small muted">
                    {c.credits} credits · Section {c.section.name}
                  </span>
                </span>
              }
              description={c.section.schedule.map((x) => `${DAY[x.day]} ${x.start}${x.type !== 'Lecture' ? ` (${x.type})` : ''}`).join(' · ')}
              actions={
                c.resume && (
                  <Button variant="primary" icon="play" onClick={() => setTab('modules')}>
                    Resume: {c.resume.title}
                  </Button>
                )
              }
            />
            <div className="layout-aside">
              <div style={{ minWidth: 0 }}>
                <Tabs
                  value={tab}
                  onChange={setTab}
                  items={[
                    { value: 'modules', label: 'Modules', count: c.modules.length },
                    { value: 'assessments', label: 'Assessments', count: s?.assessments.length },
                    { value: 'about', label: 'About' },
                  ]}
                />
                {tab === 'modules' && (
                  <Card clip>
                    <ModuleList course={c} />
                  </Card>
                )}
                {tab === 'assessments' && (
                  <Card clip>
                    {s.assessments.length === 0 ? (
                      <EmptyState icon="clipboard" title="No assessments yet" />
                    ) : (
                      s.assessments.map((a) => (
                        <ListItem
                          key={a._id}
                          to={toPath(PATHS.student.assignment, { assessmentId: a._id })}
                          leading={<IconTile icon={TYPE_ICON[a.type]} tone="brand" />}
                          title={a.title}
                          subtitle={`Due ${formatDateTime(a.dueAt)} · ${a.maxMarks} marks · ${a.weight}%`}
                          trailing={<AssessmentStatus item={a} />}
                        />
                      ))
                    )}
                  </Card>
                )}
                {tab === 'about' && (
                  <Card padded>
                    <p className="prose">{c.description || 'No description yet.'}</p>
                    <p className="small muted" style={{ marginTop: 12 }}>
                      Department: {c.department}
                    </p>
                  </Card>
                )}
              </div>

              <div className="stack">
                {s && (
                  <Card>
                    <CardHeader title="Your standing" subtitle={`Internal · ${s.internalMax} marks`} />
                    <CardBody className="stack-sm">
                      <div className="row-between small">
                        <span className="muted">Internal marks so far</span>
                        <strong className="num">{s.internal === null ? 'Not released' : formatMarks(s.internal, s.internalSoFarMax)}</strong>
                      </div>
                      <div className="row-between small">
                        <span className="muted">Attendance</span>
                        <strong className="num" style={{ color: s.attendance.percent !== null && s.attendance.percent < s.attendance.minPercent ? 'var(--c-danger)' : 'var(--c-success)' }}>
                          {formatPercent(s.attendance.percent)} · {s.attendance.attended}/{s.attendance.held}
                        </strong>
                      </div>
                      <ProgressBar value={s.attendance.percent ?? 0} tone={attendanceTone(s.attendance.percent, s.attendance.minPercent)} threshold={s.attendance.minPercent} label="Attendance" />
                      {s.attendance.needed > 0 && (
                        <p className="small danger-text">
                          Attend the next {s.attendance.needed} classes to reach {s.attendance.minPercent}%.
                        </p>
                      )}
                      <div className="row-between small">
                        <span className="muted">Coursework submitted</span>
                        <strong className="num">
                          {s.submitted} of {s.totalAssessments}
                        </strong>
                      </div>
                      {s.nextDue && (
                        <div className="row-between small">
                          <span className="muted">Next due</span>
                          <ButtonLink size="sm" variant="ghost" to={toPath(PATHS.student.assignment, { assessmentId: s.nextDue._id })}>
                            {s.nextDue.title}
                          </ButtonLink>
                        </div>
                      )}
                    </CardBody>
                  </Card>
                )}
                <Card>
                  <CardHeader title={c.instructors.length > 1 ? 'Instructors' : 'Instructor'} />
                  <CardBody className="stack">
                    {c.instructors.length === 0 && <p className="small muted">To be assigned.</p>}
                    {c.instructors.map((i) => (
                      <div key={i._id} className="stack-sm">
                        <div className="row">
                          <Avatar name={i.fullName} src={i.avatar} size={40} />
                          <div className="grow">
                            <div className="strong">{i.fullName}</div>
                            <div className="small muted">{i.officeHours ? `Office hours · ${i.officeHours}` : 'Office hours not set'}</div>
                          </div>
                        </div>
                        <a className="small row" style={{ gap: 6 }} href={`mailto:${i.email}?subject=${encodeURIComponent(`[${c.code}] `)}`}>
                          <Icon name="mail" size={14} /> {i.email}
                        </a>
                      </div>
                    ))}
                  </CardBody>
                </Card>
                <Card>
                  <CardHeader title="Progress" />
                  <CardBody className="stack-sm">
                    <div className="row-between small">
                      <span className="muted">Lessons completed</span>
                      <strong className="num">
                        {c.progress.completed} / {c.progress.total}
                      </strong>
                    </div>
                    <ProgressBar value={c.progress.completed} max={c.progress.total || 1} label="Lessons completed" />
                  </CardBody>
                </Card>
              </div>
            </div>
          </>
        );
      }}
    </QueryState>
  );
}
