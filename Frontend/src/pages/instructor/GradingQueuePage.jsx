import { Badge, ButtonLink, Card, CourseCode, DataTable, EmptyState, QueryState } from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useGradingQueue } from '@/queries';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { PATHS, toPath } from '@/config/paths';
import { formatDateTime, formatRelative } from '@/lib/format';

export default function GradingQueuePage() {
  const q = useGradingQueue();
  const isMobile = useIsMobile();
  const link = (r) => toPath(PATHS.instructor.gradingWorkspace, { assessmentId: r.assessmentId });

  return (
    <>
      <PageHeader title="Grading queue" breadcrumbs={[{ label: 'Teaching' }, { label: 'Grading queue' }]} description="Oldest submissions first. Grades stay hidden from students until you release them in the gradebook." />
      <Card clip>
        <QueryState query={q} rows={5}>
          {(rows) =>
            rows.length === 0 ? (
              <EmptyState title="Nothing to grade" description="Submissions will appear here as students turn in work." />
            ) : isMobile ? (
              rows.map((r) => (
                <ListItem key={r.assessmentId} to={link(r)} leading={<IconTile icon="clipboard" tone={r.ungraded ? 'warning' : 'success'} />} title={r.title} subtitle={`${r.course.code} · ${r.ungraded} to grade · ${r.graded}/${r.submitted} graded`} trailing={r.ungraded ? <Badge tone="warning" dot={false}>{r.ungraded}</Badge> : <Badge tone="success">Done</Badge>} />
              ))
            ) : (
              <DataTable
                caption="Grading queue"
                rows={rows}
                rowKey="assessmentId"
                columns={[
                  { key: 'title', header: 'Assessment', render: (r) => (<span className="row" style={{ gap: 8 }}><CourseCode code={r.course.code} /><span className="strong">{r.title}</span></span>) },
                  { key: 'due', header: 'Due', nowrap: true, render: (r) => formatDateTime(r.dueAt) },
                  { key: 'progress', header: 'Graded', render: (r) => <span className="num">{r.graded} / {r.submitted}</span> },
                  { key: 'todo', header: 'To grade', render: (r) => (r.ungraded ? <Badge tone="warning">{r.ungraded}{r.late ? ` · ${r.late} late` : ''}</Badge> : <Badge tone="success">Done</Badge>) },
                  { key: 'oldest', header: 'Oldest waiting', render: (r) => <span className="small muted">{r.oldestSubmittedAt ? formatRelative(r.oldestSubmittedAt) : '—'}</span> },
                  { key: 'released', header: 'Students see', render: (r) => (r.released ? <Badge tone="success">Released</Badge> : <Badge>Hidden</Badge>) },
                  { key: 'cta', header: <span className="sr-only">Open</span>, align: 'right', render: (r) => <ButtonLink to={link(r)} size="sm" variant={r.ungraded ? 'primary' : 'secondary'}>{r.ungraded ? 'Grade' : 'Review'}</ButtonLink> },
                ]}
              />
            )
          }
        </QueryState>
      </Card>
    </>
  );
}
