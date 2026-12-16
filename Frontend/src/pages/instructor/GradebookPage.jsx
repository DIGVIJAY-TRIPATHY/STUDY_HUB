import { useState } from 'react';
import { Badge, Banner, Button, Card, EmptyState, Modal, QueryState, Spinner, useToast } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { SectionPicker } from '@/components/common/SectionPicker';
import { useGradebook, useMySections, useReleaseGrades } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { downloadCsv } from '@/lib/download';
import { formatDate, formatMarks, formatPercent } from '@/lib/format';

function Cell({ c }) {
  if (c.state === 'graded')
    return (
      <span className="num">
        {c.score}
        {c.isLate && (
          <span title="Submitted late" style={{ color: 'var(--c-warning)', marginLeft: 4 }}>
            •<span className="sr-only"> (late)</span>
          </span>
        )}
      </span>
    );
  if (c.state === 'submitted') return <span className="small muted">Not graded</span>;
  if (c.state === 'missing') return <Badge tone="danger" dot={false}>Missing</Badge>;
  return <span className="small muted">—</span>;
}

function Grid({ gb, onRelease }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ minWidth: 760 }}>
        <caption className="sr-only">Gradebook for {gb.course.code} section {gb.section.name}</caption>
        <thead>
          <tr>
            <th scope="col" style={{ position: 'sticky', left: 0, zIndex: 1, background: 'var(--c-surface-2)', textAlign: 'left', padding: '10px 14px', fontSize: 12, borderBottom: '1px solid var(--c-line)' }}>Student</th>
            {gb.assessments.map((a) => (
              <th key={a._id} scope="col" style={{ textAlign: 'right', padding: '10px 14px', fontSize: 12, background: 'var(--c-surface-2)', borderBottom: '1px solid var(--c-line)', minWidth: 120, verticalAlign: 'bottom' }}>
                <div className="strong" style={{ fontSize: 12 }}>{a.title}</div>
                <div className="muted" style={{ fontWeight: 500 }}>/{a.maxMarks} · {a.weight}%</div>
                <div style={{ marginTop: 4 }}>
                  {a.gradesReleased ? (
                    <Badge tone="success" dot={false}>Released</Badge>
                  ) : a.graded > 0 ? (
                    <Button size="sm" variant="ghost" onClick={() => onRelease(a)}>Release</Button>
                  ) : (
                    <Badge dot={false}>{a.status === 'scheduled' ? 'Scheduled' : 'Hidden'}</Badge>
                  )}
                </div>
              </th>
            ))}
            <th scope="col" style={{ textAlign: 'right', padding: '10px 14px', fontSize: 12, background: '#f1f4f8', borderBottom: '1px solid var(--c-line)' }}>Internal /{gb.internalMax}</th>
          </tr>
        </thead>
        <tbody>
          {gb.students.map((s) => (
            <tr key={s._id}>
              <th scope="row" style={{ position: 'sticky', left: 0, background: '#fff', textAlign: 'left', padding: '9px 14px', borderBottom: '1px solid var(--c-line-2)', fontWeight: 400 }}>
                <div className="strong small">{s.fullName}</div>
                <div className="small muted">{s.rollNo}</div>
              </th>
              {gb.assessments.map((a) => (
                <td key={a._id} style={{ textAlign: 'right', padding: '9px 14px', borderBottom: '1px solid var(--c-line-2)' }}>
                  <Cell c={s.cells[a._id]} />
                </td>
              ))}
              <td style={{ textAlign: 'right', padding: '9px 14px', borderBottom: '1px solid var(--c-line-2)', background: 'var(--c-surface-2)' }}>
                <strong className="num">{s.internal ?? '—'}</strong>
              </td>
            </tr>
          ))}
          <tr>
            <th scope="row" style={{ position: 'sticky', left: 0, background: 'var(--c-surface-2)', textAlign: 'left', padding: '9px 14px' }} className="small muted">Class average</th>
            {gb.assessments.map((a) => (
              <td key={a._id} style={{ textAlign: 'right', padding: '9px 14px', background: 'var(--c-surface-2)' }} className="small muted num">{gb.averages[a._id] ?? '—'}</td>
            ))}
            <td style={{ textAlign: 'right', padding: '9px 14px', background: 'var(--c-surface-2)' }} className="strong num">{gb.classInternalAverage ?? '—'}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default function GradebookPage() {
  const toast = useToast();
  const isMobile = useIsMobile();
  const sections = useMySections();
  const [sectionId, setSectionId] = useUrlState('section', '');
  const active = sections.data?.find((s) => s._id === sectionId) ?? sections.data?.[0];
  const gb = useGradebook(active?._id);
  const release = useReleaseGrades(active?._id);
  const [toRelease, setToRelease] = useState(null);

  const exportCsv = () => {
    const d = gb.data;
    downloadCsv(`gradebook_${d.course.code}_${d.section.name}.csv`, [
      { header: 'Roll no', value: (s) => s.rollNo },
      { header: 'Name', value: (s) => s.fullName },
      ...d.assessments.map((a) => ({ header: `${a.title} (/${a.maxMarks})`, value: (s) => (s.cells[a._id].state === 'graded' ? s.cells[a._id].score : s.cells[a._id].state) })),
      { header: `Internal (/${d.internalMax})`, value: (s) => s.internal ?? '' },
      { header: 'Attendance %', value: (s) => s.attendancePercent ?? '' },
    ], d.students);
  };

  const unreleased = gb.data?.assessments.filter((a) => !a.gradesReleased && a.graded > 0) ?? [];

  return (
    <>
      <PageHeader
        title="Gradebook"
        breadcrumbs={[{ label: 'Teaching' }, { label: 'Gradebook' }]}
        description={gb.data ? `${gb.data.course.code} ${gb.data.course.title} · Section ${gb.data.section.name} · ${gb.data.students.length} students` : undefined}
        actions={<Button icon="download" onClick={exportCsv} disabled={!gb.data}>Export CSV</Button>}
      />
      {sections.isPending ? (
        <Spinner />
      ) : !active ? (
        <Card><EmptyState icon="grid" title="No classes this semester" /></Card>
      ) : (
        <div className="stack">
          <SectionPicker sections={sections.data} value={active._id} onChange={setSectionId} />
          {unreleased.length > 0 && (
            <Banner tone="warning" icon="eye-off">
              {unreleased.length === 1 ? `“${unreleased[0].title}” has grades that students can’t see yet.` : `${unreleased.length} assessments have grades students can’t see yet.`} Use <strong>Release</strong> in the column header when grading is complete.
            </Banner>
          )}
          <Card clip>
            <QueryState query={gb} rows={8}>
              {(d) =>
                d.assessments.length === 0 ? (
                  <EmptyState icon="grid" title="No assessments yet" description="Columns appear as you publish assessments." />
                ) : isMobile ? (
                  d.students.map((s) => (
                    <div key={s._id} className="row-between" style={{ padding: '12px 16px', borderBottom: '1px solid var(--c-line-2)' }}>
                      <div>
                        <div className="strong">{s.fullName}</div>
                        <div className="small muted">{s.rollNo} · attendance {formatPercent(s.attendancePercent)}</div>
                      </div>
                      <strong className="num">{formatMarks(s.internal, d.internalMax)}</strong>
                    </div>
                  ))
                ) : (
                  <Grid gb={d} onRelease={setToRelease} />
                )
              }
            </QueryState>
          </Card>
          {isMobile && unreleased.length > 0 && (
            <Card padded className="stack-sm">
              <strong>Release grades</strong>
              {unreleased.map((a) => (
                <div key={a._id} className="row-between">
                  <span className="small">{a.title} · {a.graded}/{a.submitted} graded</span>
                  <Button size="sm" onClick={() => setToRelease(a)}>Release</Button>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}
      <Modal
        open={Boolean(toRelease)}
        onClose={() => setToRelease(null)}
        title={`Release grades for “${toRelease?.title}”?`}
        description="Students in this section will see their marks, rubric scores and feedback, and get a notification. Later changes need a reason and are logged."
        footer={
          <>
            <Button onClick={() => setToRelease(null)}>Cancel</Button>
            <Button
              variant="primary"
              icon="send"
              loading={release.isPending}
              disabled={toRelease && toRelease.graded < toRelease.submitted}
              onClick={() =>
                release.mutate(toRelease._id, {
                  onSuccess: (r) => {
                    toast.success('Grades released', `${r.notified} students notified`);
                    setToRelease(null);
                  },
                  onError: (e) => toast.error('Couldn’t release grades', e.message),
                })
              }
            >
              Release grades
            </Button>
          </>
        }
      >
        {toRelease && (
          <div className="stack-sm">
            <p className="small">
              Graded <strong>{toRelease.graded}</strong> of <strong>{toRelease.submitted}</strong> submissions · due {formatDate(toRelease.dueAt)}
            </p>
            {toRelease.graded < toRelease.submitted && <Banner tone="danger" compact>Grade every submission before releasing.</Banner>}
          </div>
        )}
      </Modal>
    </>
  );
}
