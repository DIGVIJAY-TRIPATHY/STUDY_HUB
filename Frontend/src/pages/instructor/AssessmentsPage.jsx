import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, ButtonLink, Card, DataTable, EmptyState, Menu, Modal, ProgressBar, QueryState, Tabs, IconButton, useToast } from '@/components/ui';
import { ListItem, IconTile } from '@/components/common/ListItem';
import { TYPE_ICON, TYPE_LABEL } from '@/components/common/AssessmentStatus';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDeleteAssessment, usePublishAssessment, useTeachingAssessments } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { PATHS, toPath } from '@/config/paths';
import { formatDateTime } from '@/lib/format';

const STATUS_BADGE = {
  draft: ['neutral', 'Draft'],
  scheduled: ['info', 'Scheduled'],
  open: ['success', 'Open'],
  closed: ['neutral', 'Closed'],
};

function StatusCell({ a }) {
  if (a.status === 'closed' && !a.gradesReleased && a.counts.graded > 0) return <Badge tone="warning">Graded · not released</Badge>;
  if (a.gradesReleased) return <Badge tone="success">Released</Badge>;
  const [tone, label] = STATUS_BADGE[a.status];
  return <Badge tone={tone}>{label}</Badge>;
}

export default function AssessmentsPage() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const toast = useToast();
  const [tab, setTab] = useUrlState('tab', 'all');
  const q = useTeachingAssessments({});
  const publish = usePublishAssessment();
  const del = useDeleteAssessment();
  const [toDelete, setToDelete] = useState(null);

  const counts = useMemo(() => {
    const list = q.data ?? [];
    return {
      all: list.length,
      open: list.filter((a) => a.status === 'open').length,
      grade: list.filter((a) => a.counts.submitted > a.counts.graded).length,
      unreleased: list.filter((a) => !a.gradesReleased && a.counts.graded > 0).length,
      draft: list.filter((a) => ['draft', 'scheduled'].includes(a.status)).length,
    };
  }, [q.data]);

  const filter = (list) => {
    if (tab === 'open') return list.filter((a) => a.status === 'open');
    if (tab === 'grade') return list.filter((a) => a.counts.submitted > a.counts.graded);
    if (tab === 'unreleased') return list.filter((a) => !a.gradesReleased && a.counts.graded > 0);
    if (tab === 'draft') return list.filter((a) => ['draft', 'scheduled'].includes(a.status));
    return list;
  };

  const rowMenu = (a) => (
    <Menu
      trigger={(p) => <IconButton icon="more" label={`Actions for ${a.title}`} size="sm" {...p} />}
      items={[
        { label: 'Open grading', icon: 'check', onSelect: () => navigate(toPath(PATHS.instructor.gradingWorkspace, { assessmentId: a._id })), disabled: a.status === 'draft' },
        { label: 'Open gradebook', icon: 'grid', onSelect: () => navigate(`${PATHS.instructor.gradebook}?section=${a.sections[0]._id}`) },
        ...(a.status === 'draft'
          ? [
              { label: 'Publish now', icon: 'send', onSelect: () => publish.mutate(a._id, { onSuccess: () => toast.success('Published', 'Students have been notified.'), onError: (e) => toast.error('Couldn’t publish', e.message) }) },
              { label: 'Delete draft', icon: 'trash', danger: true, onSelect: () => setToDelete(a) },
            ]
          : []),
      ]}
    />
  );

  return (
    <>
      <PageHeader
        title="Assessments"
        breadcrumbs={[{ label: 'Teaching' }, { label: 'Assessments' }]}
        description="Assignments, quizzes, labs and projects across your classes"
        actions={<ButtonLink to={PATHS.instructor.assessmentNew} variant="primary" icon="plus">New assessment</ButtonLink>}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'all', label: 'All', count: counts.all },
          { value: 'open', label: 'Open', count: counts.open },
          { value: 'grade', label: 'To grade', count: counts.grade },
          { value: 'unreleased', label: 'Not released', count: counts.unreleased },
          { value: 'draft', label: 'Scheduled & drafts', count: counts.draft },
        ]}
      />
      <Card clip>
        <QueryState query={q} rows={6}>
          {(list) => {
            const rows = filter(list);
            if (rows.length === 0)
              return <EmptyState icon="clipboard" title="Nothing here" description={tab === 'all' ? 'Create your first assessment to get started.' : 'No assessments match this filter.'} action={tab === 'all' && <ButtonLink to={PATHS.instructor.assessmentNew} variant="primary" icon="plus">New assessment</ButtonLink>} />;
            if (isMobile)
              return rows.map((a) => (
                <ListItem key={a._id} leading={<IconTile icon={TYPE_ICON[a.type]} tone="brand" />} title={a.title} subtitle={`${a.course.code} · due ${formatDateTime(a.dueAt)} · ${a.counts.submitted}/${a.counts.eligible} submitted`} trailing={rowMenu(a)}>
                  <div style={{ marginTop: 6 }}><StatusCell a={a} /></div>
                </ListItem>
              ));
            return (
              <DataTable
                caption="Assessments"
                rows={rows}
                columns={[
                  { key: 'title', header: 'Assessment', render: (a) => (<><div className="strong">{a.title}</div><div className="small muted">{a.course.code} · Sec {a.sections.map((s) => s.name).join(', ')} · {TYPE_LABEL[a.type]}</div></>) },
                  { key: 'marks', header: 'Marks', align: 'right', render: (a) => <span className="num">{a.maxMarks} · {a.weight}%</span>, nowrap: true },
                  { key: 'due', header: 'Due', nowrap: true, render: (a) => formatDateTime(a.dueAt) },
                  { key: 'status', header: 'Status', render: (a) => <StatusCell a={a} /> },
                  { key: 'subs', header: 'Submitted', render: (a) => (<span className="row" style={{ gap: 8 }}><span style={{ width: 70 }}><ProgressBar value={a.counts.submitted} max={a.counts.eligible || 1} height={5} label="Submitted" /></span><span className="small muted num">{a.counts.submitted}/{a.counts.eligible}</span></span>) },
                  { key: 'grade', header: 'To grade', align: 'right', render: (a) => <span className="num">{a.counts.submitted - a.counts.graded}</span> },
                  { key: 'cta', header: <span className="sr-only">Actions</span>, align: 'right', render: (a) => (<span className="row" style={{ justifyContent: 'flex-end', gap: 4 }}>{a.counts.submitted > a.counts.graded && <ButtonLink to={toPath(PATHS.instructor.gradingWorkspace, { assessmentId: a._id })} size="sm">Grade</ButtonLink>}{rowMenu(a)}</span>) },
                ]}
              />
            );
          }}
        </QueryState>
      </Card>
      <Modal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Delete draft?"
        description="This draft hasn’t been published, so students never saw it."
        size="sm"
        footer={
          <>
            <Button onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="dangerSolid" loading={del.isPending} onClick={() => del.mutate(toDelete._id, { onSuccess: () => { toast.success('Draft deleted'); setToDelete(null); }, onError: (e) => toast.error('Couldn’t delete', e.message) })}>
              Delete
            </Button>
          </>
        }
      >
        <p className="strong">{toDelete?.title}</p>
      </Modal>
    </>
  );
}
