import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Avatar, Badge, Banner, Button, Card, CardBody, CardHeader, ChipGroup, EmptyState, Icon, IconButton, QueryState, SegmentedControl, Spinner, TextArea, TextField, useToast,
} from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { StickyActions } from '@/components/layout/StickyActions';
import { useGradeSubmission, useGradingSubmission, useGradingSubmissions } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { PATHS } from '@/config/paths';
import { formatBytes, formatDateTime, formatMarks } from '@/lib/format';

const SUB_BADGE = {
  graded: ['success', 'Graded'],
  submitted: ['warning', 'To grade'],
  draft: ['neutral', 'Draft only'],
  not_submitted: ['neutral', 'Not submitted'],
};

function SubmissionList({ rows, activeId, onPick, filter, setFilter }) {
  const filtered = rows.filter((r) => (filter === 'todo' ? r.status === 'submitted' : filter === 'graded' ? r.status === 'graded' : true));
  return (
    <Card clip>
      <div style={{ padding: 10, borderBottom: '1px solid var(--c-line-2)' }}>
        <ChipGroup
          label="Filter submissions"
          value={filter}
          onChange={setFilter}
          items={[
            { value: 'todo', label: 'To grade', count: rows.filter((r) => r.status === 'submitted').length },
            { value: 'graded', label: 'Graded', count: rows.filter((r) => r.status === 'graded').length },
            { value: 'all', label: 'All', count: rows.length },
          ]}
        />
      </div>
      <ul style={{ listStyle: 'none', padding: 0, maxHeight: 'calc(100dvh - 260px)', overflowY: 'auto' }}>
        {filtered.length === 0 && <EmptyState title="Nothing here" />}
        {filtered.map((r) => {
          const [tone, label] = SUB_BADGE[r.status];
          const active = r._id && r._id === activeId;
          return (
            <li key={r.student._id}>
              <button
                type="button"
                disabled={!r._id}
                onClick={() => onPick(r._id)}
                aria-current={active ? 'true' : undefined}
                className="row"
                style={{ width: '100%', padding: '10px 12px', borderBottom: '1px solid var(--c-line-2)', textAlign: 'left', background: active ? 'var(--c-brand-50)' : 'transparent', boxShadow: active ? 'inset 3px 0 0 var(--c-brand-600)' : 'none', opacity: r._id ? 1 : 0.6 }}
              >
                <Avatar name={r.student.fullName} src={r.student.avatar} size={28} />
                <span className="grow">
                  <span className="strong truncate" style={{ display: 'block', fontSize: 'var(--fs-sm)' }}>{r.student.fullName}</span>
                  <span className="small muted">{r.submittedAt ? formatDateTime(r.submittedAt) : r.student.rollNo}</span>
                </span>
                {r.isLate ? <Badge tone="danger" dot={false}>Late</Badge> : r.status === 'graded' ? <Badge tone={tone} dot={false}>{r.total}</Badge> : <Badge tone={tone} dot={false}>{label}</Badge>}
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function FileViewer({ sub }) {
  const [active, setActive] = useState(0);
  const file = sub.files[active];
  return (
    <Card clip style={{ display: 'flex', flexDirection: 'column', minHeight: 420 }}>
      <div className="row wrap" style={{ padding: '10px 14px', borderBottom: '1px solid var(--c-line-2)', gap: 8 }}>
        {sub.files.map((f, i) => (
          <button key={f._id} type="button" onClick={() => setActive(i)} aria-pressed={i === active} className="row small" style={{ gap: 6, padding: '5px 10px', borderRadius: 999, border: '1px solid var(--c-control)', background: i === active ? 'var(--c-ink)' : '#fff', color: i === active ? '#fff' : 'inherit' }}>
            <Icon name="file" size={14} /> {f.name}
          </button>
        ))}
        {sub.link && (
          <a href={sub.link} target="_blank" rel="noopener noreferrer" className="row small" style={{ gap: 6 }}>
            <Icon name="link" size={14} /> Link
          </a>
        )}
        <span style={{ marginLeft: 'auto' }}>
          <Badge tone={sub.similarityPercent >= 30 ? 'danger' : sub.similarityPercent >= 15 ? 'warning' : 'success'}>Similarity {sub.similarityPercent}%</Badge>
        </span>
      </div>
      {!file ? (
        <EmptyState icon="file" title="No files" description="This submission only has a link." />
      ) : file.preview ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div className="small muted" style={{ padding: '6px 14px', borderBottom: '1px solid var(--c-line-2)', fontFamily: 'var(--font-mono)' }}>
            {file.preview.filename}
          </div>
          <pre style={{ flex: 1, margin: 0, padding: '14px 16px', overflow: 'auto', fontFamily: 'var(--font-mono)', fontSize: 12.5, lineHeight: 1.65, background: '#fcfcfd', color: 'var(--c-text)', maxHeight: 520 }}>
            {file.preview.content}
          </pre>
        </div>
      ) : (
        <EmptyState icon="file" title={file.name} description={`${formatBytes(file.sizeBytes)} · no inline preview for this file type`} action={file.url && <a href={file.url} target="_blank" rel="noopener noreferrer">Open file</a>} />
      )}
      {sub.note && (
        <div className="small" style={{ padding: '10px 14px', borderTop: '1px solid var(--c-line-2)', background: '#fffbf0', color: '#5c3600' }}>
          <strong>Student note:</strong> {sub.note}
        </div>
      )}
    </Card>
  );
}

function RubricScorer({ assessment, sub, onSaved, hasNext }) {
  const toast = useToast();
  const grade = useGradeSubmission(assessment._id);
  const initialScores = useMemo(() => Object.fromEntries(assessment.rubric.map((r) => [r._id, sub.grade?.scores.find((s) => s.criterion === r._id)?.points ?? ''])), [assessment.rubric, sub]);
  const [scores, setScores] = useState(initialScores);
  const [feedback, setFeedback] = useState(sub.grade?.feedback ?? '');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setScores(initialScores);
    setFeedback(sub.grade?.feedback ?? '');
    setReason('');
    setErrors({});
  }, [initialScores, sub.grade?.feedback]);

  const raw = assessment.rubric.reduce((n, r) => n + (Number(scores[r._id]) || 0), 0);
  const lateDays = sub.isLate ? Math.min(sub.lateDays, assessment.latePolicy.maxLateDays) : 0;
  const penalty = Math.round(raw * (assessment.latePolicy.penaltyPerDay / 100) * lateDays * 10) / 10;
  const complete = assessment.rubric.every((r) => scores[r._id] !== '' && scores[r._id] !== null);
  const released = assessment.gradesReleased;

  const save = (next) => {
    const errs = {};
    assessment.rubric.forEach((r) => {
      const v = Number(scores[r._id]);
      if (scores[r._id] === '' || !Number.isFinite(v) || v < 0 || v > r.maxPoints) errs[r._id] = `0–${r.maxPoints}`;
    });
    if (released && !reason.trim()) errs.reason = 'Grades are released — give a reason for this change';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    grade.mutate(
      { submissionId: sub._id, scores: assessment.rubric.map((r) => ({ criterion: r._id, points: Number(scores[r._id]) })), feedback, reason: reason || undefined },
      {
        onSuccess: (res) => {
          toast.success(`Saved · ${formatMarks(res.total, assessment.maxMarks)}`);
          onSaved(next);
        },
        onError: (e) => {
          setErrors(e.fieldErrors ?? {});
          toast.error('Couldn’t save grade', e.message);
        },
      },
    );
  };

  return (
    <Card>
      <CardHeader title="Rubric" actions={<strong className="num" style={{ fontSize: 18 }}>{formatMarks(Math.max(0, Math.round((raw - penalty) * 10) / 10), assessment.maxMarks)}</strong>} />
      <CardBody className="stack">
        {assessment.rubric.map((r) => (
          <div key={r._id} className="stack-sm">
            <div className="row-between" style={{ alignItems: 'flex-start' }}>
              <div>
                <div className="strong small">{r.title}</div>
                {r.description && <div className="small muted">{r.description}</div>}
              </div>
              <TextField
                aria-label={`${r.title} score out of ${r.maxPoints}`}
                type="number"
                min={0}
                max={r.maxPoints}
                step="0.5"
                inputMode="decimal"
                value={scores[r._id]}
                onChange={(e) => setScores((s) => ({ ...s, [r._id]: e.target.value }))}
                error={errors[r._id]}
                style={{ width: 84, textAlign: 'right' }}
              />
            </div>
            <div className="row wrap" style={{ gap: 6 }}>
              {r.levels.map((l) => (
                <button
                  key={l.label}
                  type="button"
                  className="small"
                  onClick={() => setScores((s) => ({ ...s, [r._id]: String(l.max) }))}
                  style={{ padding: '3px 9px', borderRadius: 999, border: '1px solid var(--c-control)', background: Number(scores[r._id]) >= l.min && Number(scores[r._id]) <= l.max && scores[r._id] !== '' ? 'var(--c-brand-50)' : '#fff' }}
                >
                  {l.label} {l.min}–{l.max}
                </button>
              ))}
            </div>
          </div>
        ))}
        {sub.isLate && (
          <Banner tone="warning" compact>
            Late by {sub.lateDays} day(s): −{assessment.latePolicy.penaltyPerDay}%/day → −{penalty} marks applied automatically.
          </Banner>
        )}
        <TextArea label="Feedback to student" rows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={5000} />
        {released && <TextField label="Reason for change" value={reason} onChange={(e) => setReason(e.target.value)} error={errors.reason} hint="Required because grades are already released. Logged in the audit trail." />}
        <StickyActions>
          <Button onClick={() => save(false)} loading={grade.isPending} disabled={!complete}>
            Save
          </Button>
          <Button variant="primary" iconRight="chevron-right" onClick={() => save(true)} loading={grade.isPending} disabled={!complete || !hasNext} fullWidth>
            Save & next
          </Button>
        </StickyActions>
        {!released && (
          <p className="small muted row" style={{ gap: 6 }}>
            <Icon name="eye-off" size={14} /> Hidden from students until you release grades.
          </p>
        )}
      </CardBody>
    </Card>
  );
}

export default function GradingWorkspacePage() {
  const { assessmentId } = useParams();
  const isMobile = useIsMobile();
  const list = useGradingSubmissions(assessmentId);
  const [selected, setSelected] = useUrlState('submission', '');
  const [filter, setFilter] = useState('todo');
  const [mobileView, setMobileView] = useState('rubric');

  const rows = list.data?.submissions ?? [];
  const graded = rows.filter((r) => r._id);
  const activeId = selected || rows.find((r) => r.status === 'submitted')?._id || graded[0]?._id || '';
  const sub = useGradingSubmission(activeId);
  const idx = graded.findIndex((r) => r._id === activeId);
  const nextUngraded = graded.slice(idx + 1).find((r) => r.status === 'submitted') ?? graded.find((r) => r.status === 'submitted' && r._id !== activeId);

  const onSaved = (goNext) => {
    if (goNext && nextUngraded) setSelected(nextUngraded._id);
  };

  return (
    <QueryState query={list} rows={6}>
      {({ assessment }) => (
        <>
          <PageHeader
            title={assessment.title}
            breadcrumbs={[{ label: 'Grading queue', to: PATHS.instructor.grading }, { label: assessment.course.code }, { label: assessment.title }]}
            description={`${assessment.course.code} · ${assessment.maxMarks} marks · ${rows.filter((r) => r.status === 'graded').length} of ${graded.length} submissions graded`}
            actions={assessment.gradesReleased ? <Badge tone="success">Grades released</Badge> : <Badge tone="warning">Grades hidden until released</Badge>}
          />
          {graded.length === 0 ? (
            <Card><EmptyState icon="clipboard" title="No submissions yet" description="Students haven’t submitted this assessment yet." /></Card>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '260px minmax(0, 1fr) 340px', gap: 14, alignItems: 'start' }}>
              {(!isMobile || mobileView === 'list') && <SubmissionList rows={rows} activeId={activeId} onPick={(id) => { setSelected(id); if (isMobile) setMobileView('rubric'); }} filter={filter} setFilter={setFilter} />}
              {isMobile && (
                <div className="row-between">
                  <SegmentedControl label="View" value={mobileView} onChange={setMobileView} items={[{ value: 'list', label: 'Students' }, { value: 'files', label: 'Files' }, { value: 'rubric', label: 'Rubric' }]} />
                  {idx > 0 && <IconButton icon="chevron-left" label="Previous student" onClick={() => setSelected(graded[idx - 1]._id)} />}
                </div>
              )}
              {sub.isPending ? (
                <Spinner />
              ) : sub.isError ? (
                <Banner tone="danger">{sub.error.message}</Banner>
              ) : (
                <>
                  {(!isMobile || mobileView === 'files') && (
                    <div className="stack-sm" style={{ minWidth: 0 }}>
                      <div className="row-between">
                        <div>
                          <strong>{sub.data.student.fullName}</strong> <span className="small muted">· Roll {sub.data.student.rollNo} · attempt {sub.data.attempt}</span>
                        </div>
                        <span className="small muted">Submitted {formatDateTime(sub.data.submittedAt)}{sub.data.isLate ? ` · ${sub.data.lateDays}d late` : ' · on time'}</span>
                      </div>
                      <FileViewer key={sub.data._id} sub={sub.data} />
                    </div>
                  )}
                  {(!isMobile || mobileView === 'rubric') && <RubricScorer key={sub.data._id} assessment={assessment} sub={sub.data} onSaved={onSaved} hasNext={Boolean(nextUngraded)} />}
                </>
              )}
            </div>
          )}
        </>
      )}
    </QueryState>
  );
}
