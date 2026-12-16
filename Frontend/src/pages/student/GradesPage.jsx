import { Badge, Card, CardBody, CardHeader, CourseCode, DataTable, EmptyState, QueryState, StatTile, ButtonLink } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { useMyGrades } from '@/queries';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { PATHS, toPath } from '@/config/paths';
import { formatDate, formatMarks, formatPercent } from '@/lib/format';

export default function GradesPage() {
  const q = useMyGrades();
  const isMobile = useIsMobile();
  return (
    <>
      <PageHeader
        title="Grades & feedback"
        breadcrumbs={[{ label: 'Academics' }, { label: 'Grades' }]}
        description={q.data ? `Internal assessment is ${q.data.internalMax} marks per course. Only released grades count.` : undefined}
      />
      <QueryState query={q} rows={6}>
        {(d) => {
          const prev = d.history.at(-2)?.sgpa;
          const delta = d.lastSgpa && prev ? d.lastSgpa - prev : null;
          return (
            <div className="stack">
              <div className="grid-4">
                <StatTile label="CGPA" value={d.cgpa?.toFixed(2) ?? '—'} suffix="/ 10" hint="Official · up to last semester" />
                <StatTile label="Last SGPA" value={d.lastSgpa?.toFixed(2) ?? '—'} hint={delta !== null ? `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(2)} vs previous` : undefined} trend={delta === null ? undefined : delta >= 0 ? 'up' : 'down'} />
                <StatTile label="Credits earned" value={d.creditsEarned} suffix={`/ ${d.creditsRequired}`} hint="Towards graduation" />
                <StatTile label="Courses this semester" value={d.courses.length} hint="Internal marks are provisional" />
              </div>

              <div className="layout-aside">
                <Card clip>
                  <CardHeader title="Internal marks · current semester" actions={<Badge tone="warning">Provisional</Badge>} />
                  {d.courses.length === 0 ? (
                    <EmptyState icon="chart" title="No courses this semester" />
                  ) : isMobile ? (
                    d.courses.map((c) => (
                      <div key={c._id} className="row" style={{ padding: '12px 16px', borderBottom: '1px solid var(--c-line-2)' }}>
                        <CourseCode code={c.code} />
                        <span className="grow truncate">{c.title}</span>
                        <strong className="num">{c.internal === null ? '—' : formatMarks(c.internal, c.internalSoFarMax)}</strong>
                      </div>
                    ))
                  ) : (
                    <DataTable
                      caption="Internal marks by course"
                      rows={d.courses}
                      columns={[
                        { key: 'code', header: 'Course', render: (c) => (<span className="row" style={{ gap: 8 }}><CourseCode code={c.code} /><span>{c.title}</span></span>) },
                        { key: 'credits', header: 'Credits', align: 'right', render: (c) => <span className="num">{c.credits}</span> },
                        {
                          key: 'components',
                          header: 'Released components',
                          render: (c) => {
                            const rel = c.components.filter((x) => x.released);
                            return rel.length ? (
                              <span className="small">
                                {rel.map((x) => `${x.title}: ${x.score === null ? '—' : formatMarks(x.score, x.maxMarks)}`).join(' · ')}
                              </span>
                            ) : (
                              <span className="small muted">None yet</span>
                            );
                          },
                        },
                        { key: 'internal', header: 'Internal so far', align: 'right', nowrap: true, render: (c) => <strong className="num">{c.internal === null ? '—' : formatMarks(c.internal, c.internalSoFarMax)}</strong> },
                        { key: 'att', header: 'Attendance', align: 'right', render: (c) => <Badge tone={c.attendancePercent !== null && c.attendancePercent < 75 ? 'danger' : 'success'}>{formatPercent(c.attendancePercent)}</Badge> },
                      ]}
                    />
                  )}
                </Card>

                <div className="stack">
                  <Card>
                    <CardHeader title="Recent feedback" />
                    {d.recentFeedback.length === 0 ? (
                      <EmptyState icon="message" title="No feedback yet" description="Feedback appears when grades are released." />
                    ) : (
                      d.recentFeedback.map((f) => (
                        <div key={f.assessmentId} style={{ padding: '12px 20px', borderBottom: '1px solid var(--c-line-2)' }}>
                          <div className="row-between">
                            <strong>{f.title}</strong>
                            <strong className="num">{formatMarks(f.score, f.maxMarks)}</strong>
                          </div>
                          <div className="small muted" style={{ margin: '2px 0 6px' }}>
                            {f.course.code} · {f.gradedBy?.fullName} · released {formatDate(f.releasedAt)}
                          </div>
                          {f.feedback && <p style={{ background: 'var(--c-surface-2)', borderRadius: 8, padding: '8px 10px', fontSize: 'var(--fs-sm)', color: 'var(--c-text-2)' }}>{f.feedback}</p>}
                          <ButtonLink to={toPath(PATHS.student.assignment, { assessmentId: f.assessmentId })} size="sm" variant="ghost" style={{ marginTop: 4, paddingLeft: 0 }}>
                            View rubric
                          </ButtonLink>
                        </div>
                      ))
                    )}
                  </Card>
                  {d.history.length > 0 && (
                    <Card>
                      <CardHeader title="Semester history" />
                      <CardBody>
                        {d.history.map((h) => (
                          <div key={h.semester} className="row-between small" style={{ padding: '6px 0' }}>
                            <span className="muted">Semester {h.semester} · {h.credits} credits</span>
                            <strong className="num">SGPA {h.sgpa.toFixed(2)}</strong>
                          </div>
                        ))}
                      </CardBody>
                    </Card>
                  )}
                </div>
              </div>
            </div>
          );
        }}
      </QueryState>
    </>
  );
}
