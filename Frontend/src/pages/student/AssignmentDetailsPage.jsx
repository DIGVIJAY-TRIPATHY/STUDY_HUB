import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Badge, Banner, Button, Card, CardBody, CardHeader, Checkbox, CourseCode, DataTable, Dropzone, EmptyState, Icon, IconButton,
  Modal, ProgressBar, QueryState, SegmentedControl, TextArea, TextField, useToast,
} from '@/components/ui';
import { IconTile } from '@/components/common/ListItem';
import { AssessmentStatus } from '@/components/common/AssessmentStatus';
import { PageHeader } from '@/components/layout/PageHeader';
import { StickyActions } from '@/components/layout/StickyActions';
import { useAssessment, useMySubmission, useRemoveSubmissionFile, useSaveDraft, useSubmit, useUploadSubmissionFiles } from '@/queries';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { PATHS } from '@/config/paths';
import { UPLOAD } from '@/config/constants';
import { formatBytes, formatDateTime, formatDeadline, formatMarks, formatRelative } from '@/lib/format';

function Instructions({ a }) {
  return (
    <Card>
      <CardHeader title="Instructions" subtitle={`Posted by ${a.createdBy?.fullName ?? 'your instructor'} · ${formatDateTime(a.createdAt)}`} />
      <CardBody>
        <p className="prose">{a.instructions}</p>
        {a.attachments.length > 0 && (
          <div className="row wrap" style={{ marginTop: 14, gap: 8 }}>
            {a.attachments.map((f) => (
              <span key={f._id} className="row small" style={{ gap: 6, border: '1px solid var(--c-control)', borderRadius: 999, padding: '6px 12px' }}>
                <Icon name="file" size={14} /> {f.name} · {formatBytes(f.sizeBytes)}
              </span>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function Rubric({ a, grade }) {
  const scoreOf = (id) => grade?.scores.find((s) => s.criterion === id)?.points;
  return (
    <Card clip>
      <CardHeader title="Rubric" subtitle={`${a.maxMarks} marks`} />
      <DataTable
        rows={a.rubric}
        columns={[
          { key: 'title', header: 'Criterion', render: (r) => (<><div className="strong">{r.title}</div>{r.description && <div className="small muted">{r.description}</div>}</>) },
          ...(grade ? [{ key: 'score', header: 'Your score', align: 'right', render: (r) => <span className="num strong">{scoreOf(r._id) ?? '—'}</span> }] : []),
          { key: 'max', header: 'Max', align: 'right', render: (r) => <span className="num">{r.maxPoints}</span> },
        ]}
      />
    </Card>
  );
}

function GradeCard({ a, sub }) {
  const g = sub.grade;
  return (
    <Card>
      <CardHeader title="Your grade" actions={<Badge tone="success">Released</Badge>} />
      <CardBody className="stack-sm">
        <div style={{ fontSize: 34, fontWeight: 750, color: 'var(--c-ink)' }} className="num">
          {formatMarks(g.total, a.maxMarks)}
        </div>
        {g.latePenalty > 0 && (
          <p className="small muted">
            Rubric total {g.rawTotal} − late penalty {g.latePenalty}
          </p>
        )}
        {g.feedback && (
          <blockquote style={{ margin: 0, background: 'var(--c-surface-2)', borderRadius: 10, padding: '10px 12px', fontSize: 'var(--fs-base)', color: 'var(--c-text-2)' }}>
            {g.feedback}
          </blockquote>
        )}
        <p className="small muted">
          Graded by {g.gradedBy?.fullName ?? 'instructor'} · {formatDateTime(g.gradedAt)}
        </p>
        <p className="small muted">Questions about this grade? Contact your instructor within 7 days of release to request a re-evaluation.</p>
      </CardBody>
    </Card>
  );
}

function SubmissionPanel({ a, sub }) {
  const toast = useToast();
  const upload = useUploadSubmissionFiles(a._id);
  const remove = useRemoveSubmissionFile(a._id);
  const save = useSaveDraft(a._id);
  const submit = useSubmit(a._id);
  const [progress, setProgress] = useState(null);
  const [link, setLink] = useState(sub?.link ?? '');
  const [note, setNote] = useState(sub?.note ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    setLink(sub?.link ?? '');
    setNote(sub?.note ?? '');
  }, [sub?._id, sub?.link, sub?.note]);

  const status = a.myStatus;
  const editable = ['todo', 'draft', 'late_open'].includes(status) || (status === 'submitted' && sub && sub.attempt < a.maxAttempts && !sub.grade);
  const isDraft = sub?.status === 'draft';
  const dirty = (sub?.link ?? '') !== link || (sub?.note ?? '') !== note;

  const onFiles = (files) => {
    setProgress(0);
    upload.mutate(
      { files, onProgress: setProgress },
      {
        onSuccess: () => toast.success(`${files.length === 1 ? files[0].name : `${files.length} files`} uploaded`),
        onError: (e) => toast.error('Upload failed', e.message),
        onSettled: () => setProgress(null),
      },
    );
  };

  const saveDraft = () =>
    save.mutateAsync({ link, note }).then(
      () => {
        setFieldErrors({});
        return true;
      },
      (e) => {
        setFieldErrors(e.fieldErrors ?? {});
        toast.error('Couldn’t save draft', e.message);
        return false;
      },
    );

  const doSubmit = async () => {
    if (dirty && !(await saveDraft())) return;
    submit.mutate(undefined, {
      onSuccess: (s) => {
        setConfirmOpen(false);
        setConfirmed(false);
        toast.success(s.isLate ? 'Submitted late' : 'Submitted for grading', `Receipt ${s._id.slice(-6).toUpperCase()} · ${formatDateTime(s.submittedAt)}`);
      },
      onError: (e) => {
        setConfirmOpen(false);
        toast.error('Couldn’t submit', e.message);
      },
    });
  };

  const startNewAttempt = () => save.mutate({ link, note }, { onError: (e) => toast.error('Couldn’t start a new attempt', e.message) });

  if (status === 'scheduled') {
    return (
      <Card>
        <CardHeader title="Your submission" />
        <EmptyState icon="clock" title="Not open yet" description={`Opens ${formatDeadline(a.opensAt)}.`} />
      </Card>
    );
  }

  if (sub?.status === 'submitted') {
    return (
      <Card>
        <CardHeader title="Your submission" subtitle={`Attempt ${sub.attempt} of ${a.maxAttempts}`} actions={<AssessmentStatus item={{ ...a, isLate: sub.isLate, myScore: sub.grade?.total }} />} />
        <CardBody className="stack-sm">
          <Banner tone={sub.isLate ? 'warning' : 'success'} compact>
            Submitted {formatDeadline(sub.submittedAt)}
            {sub.isLate ? ` · ${sub.lateDays} day(s) late — late penalty applies` : ' · on time'}
          </Banner>
          {sub.files.map((f) => (
            <div key={f._id} className="row" style={{ padding: '6px 0' }}>
              <IconTile icon="file" tone="brand" size={32} />
              <span className="grow">
                <span className="strong truncate" style={{ display: 'block' }}>{f.name}</span>
                <span className="small muted">{formatBytes(f.sizeBytes)}</span>
              </span>
            </div>
          ))}
          {sub.link && (
            <a href={sub.link} target="_blank" rel="noopener noreferrer" className="small row" style={{ gap: 6 }}>
              <Icon name="link" size={14} /> {sub.link}
            </a>
          )}
          {editable && (
            <Button onClick={startNewAttempt} loading={save.isPending} icon="refresh">
              Start attempt {sub.attempt + 1} of {a.maxAttempts}
            </Button>
          )}
        </CardBody>
      </Card>
    );
  }

  if (status === 'missing') {
    return (
      <Card>
        <CardHeader title="Your submission" actions={<Badge tone="danger">Missing</Badge>} />
        <CardBody>
          <Banner tone="danger" compact icon="clock">
            Submissions closed {formatDeadline(a.closesAt)}.
          </Banner>
          <p className="small muted" style={{ marginTop: 10 }}>
            Missed it for a medical or official reason? Contact your instructor to request an extension.
          </p>
        </CardBody>
      </Card>
    );
  }

  const files = sub?.files ?? [];
  const canSubmit = files.length > 0 || link.trim().length > 0;

  return (
    <Card>
      <CardHeader
        title="Your submission"
        subtitle={`Attempt ${sub?.attempt ?? 1} of ${a.maxAttempts}`}
        actions={isDraft ? <Badge tone="brand">Draft saved {formatRelative(sub.updatedAt)}</Badge> : null}
      />
      <CardBody className="stack">
        {status === 'late_open' && (
          <Banner tone="warning" compact>
            The due date has passed. Submitting now applies −{a.latePolicy.penaltyPerDay}% per day. Closes {formatRelative(a.closesAt)}.
          </Banner>
        )}
        <Dropzone accept={UPLOAD.submissionTypes} maxSizeMb={UPLOAD.maxSizeMb} onFiles={onFiles} onReject={(m) => toast.error('File not added', m)} disabled={upload.isPending} />
        {progress !== null && (
          <div className="stack-sm">
            <span className="small muted">Uploading… {progress}%</span>
            <ProgressBar value={progress} label="Upload progress" />
          </div>
        )}
        {files.length > 0 && (
          <ul style={{ listStyle: 'none', padding: 0 }} aria-label="Attached files">
            {files.map((f) => (
              <li key={f._id} className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--c-line-2)' }}>
                <IconTile icon="file" tone="brand" size={32} />
                <span className="grow">
                  <span className="strong truncate" style={{ display: 'block' }}>{f.name}</span>
                  <span className="small muted">{formatBytes(f.sizeBytes)} · uploaded {formatRelative(f.uploadedAt)}</span>
                </span>
                <IconButton
                  icon="trash"
                  label={`Remove ${f.name}`}
                  size="sm"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(f._id, { onError: (e) => toast.error('Couldn’t remove file', e.message) })}
                />
              </li>
            ))}
          </ul>
        )}
        <TextField label="Link" optional placeholder="https://github.com/… or Postman collection" value={link} onChange={(e) => setLink(e.target.value)} error={fieldErrors.link} type="url" inputMode="url" />
        <TextArea label="Note to instructor" optional value={note} onChange={(e) => setNote(e.target.value)} error={fieldErrors.note} rows={3} maxLength={2000} />
        <StickyActions>
          <Button onClick={saveDraft} loading={save.isPending} disabled={!dirty} fullWidth>
            Save draft
          </Button>
          <Button variant="primary" icon="send" onClick={() => setConfirmOpen(true)} disabled={!canSubmit || upload.isPending} fullWidth>
            Submit
          </Button>
        </StickyActions>
        <p className="small muted">
          Late policy: −{a.latePolicy.penaltyPerDay}% per day for up to {a.latePolicy.maxLateDays} days, then submissions close ({formatDeadline(a.closesAt)}).
        </p>
      </CardBody>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Submit for grading?"
        description={`${files.length} file(s)${link ? ' and a link' : ''} · attempt ${sub?.attempt ?? 1} of ${a.maxAttempts}`}
        footer={
          <>
            <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button variant="primary" icon="send" disabled={!confirmed} loading={submit.isPending || save.isPending} onClick={doSubmit}>
              Submit
            </Button>
          </>
        }
      >
        <Checkbox label="I confirm this is my own work and follows the academic integrity policy." checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
      </Modal>
    </Card>
  );
}

export default function AssignmentDetailsPage() {
  const { assessmentId } = useParams();
  const isMobile = useIsMobile();
  const a = useAssessment(assessmentId);
  const sub = useMySubmission(assessmentId);
  const [view, setView] = useState('submit');

  return (
    <QueryState query={a} rows={6}>
      {(as) => (
        <>
          <PageHeader
            title={as.title}
            breadcrumbs={[{ label: 'Assignments', to: PATHS.student.assignments }, { label: as.course.code }, { label: as.title }]}
            eyebrow={
              <span className="row" style={{ gap: 8 }}>
                <CourseCode code={as.course.code} />
                <AssessmentStatus item={{ ...as, myScore: sub.data?.grade?.total, isLate: sub.data?.isLate }} />
              </span>
            }
            description={
              <>
                Due <strong style={{ color: 'var(--c-ink)' }}>{formatDeadline(as.dueAt)}</strong> · {formatRelative(as.dueAt)} · {as.maxMarks} marks · {as.weight}% of internal
              </>
            }
          />
          {isMobile && (
            <div style={{ marginBottom: 12 }}>
              <SegmentedControl
                label="View"
                value={view}
                onChange={setView}
                items={[
                  { value: 'instructions', label: 'Instructions' },
                  { value: 'rubric', label: 'Rubric' },
                  { value: 'submit', label: sub.data?.grade ? 'Grade' : 'Submit' },
                ]}
              />
            </div>
          )}
          <div className="layout-aside">
            {(!isMobile || view !== 'submit') && (
              <div className="stack" style={{ minWidth: 0 }}>
                {(!isMobile || view === 'instructions') && <Instructions a={as} />}
                {(!isMobile || view === 'rubric') && <Rubric a={as} grade={sub.data?.grade} />}
              </div>
            )}
            {(!isMobile || view === 'submit') && (
              <div className="stack" style={{ position: isMobile ? 'static' : 'sticky', top: 80 }}>
                <QueryState query={sub} rows={3}>
                  {(s) => (
                    <>
                      {s?.grade && <GradeCard a={as} sub={s} />}
                      <SubmissionPanel a={as} sub={s} />
                    </>
                  )}
                </QueryState>
              </div>
            )}
          </div>
        </>
      )}
    </QueryState>
  );
}
