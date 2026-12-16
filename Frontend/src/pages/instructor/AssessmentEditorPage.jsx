import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Banner, Button, Card, CardBody, CardHeader, Checkbox, IconButton, QueryState, SelectField, TextArea, TextField, useToast } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCreateAssessment, useMySections } from '@/queries';
import { useForm } from '@/hooks/useForm';
import { ASSESSMENT_TYPES } from '@/config/constants';
import { PATHS } from '@/config/paths';

/** datetime-local value in IST for N days from now at a given time. */
function istLocal(daysFromNow, time) {
  const d = new Date(Date.now() + daysFromNow * 864e5);
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
  return `${date}T${time}`;
}
/** "2026-11-20T23:59" interpreted as IST → ISO string. */
const istToIso = (local) => (local ? new Date(`${local}:00+05:30`).toISOString() : '');

const criterion = z.object({ title: z.string().trim().min(1, 'Name the criterion'), description: z.string().max(300), maxPoints: z.coerce.number().int().positive('Must be > 0') });
const schema = z
  .object({
    title: z.string().trim().min(3, 'Add a title').max(120),
    type: z.enum(['assignment', 'quiz', 'lab', 'project']),
    sectionIds: z.array(z.string()).min(1, 'Choose at least one class'),
    instructions: z.string().trim().min(10, 'Add instructions students can follow').max(5000),
    maxMarks: z.coerce.number().int().min(1, 'At least 1').max(1000),
    weight: z.coerce.number().min(0).max(100, 'At most 100%'),
    opensAt: z.string().min(1, 'Required'),
    dueAt: z.string().min(1, 'Required'),
    penaltyPerDay: z.coerce.number().min(0).max(100),
    maxLateDays: z.coerce.number().int().min(0).max(14),
    maxAttempts: z.coerce.number().int().min(1).max(5),
    rubric: z.array(criterion).min(1, 'Add at least one criterion'),
  })
  .refine((v) => new Date(`${v.dueAt}:00+05:30`) > new Date(`${v.opensAt}:00+05:30`), { path: ['dueAt'], message: 'Due time must be after the opening time' })
  .refine((v) => v.rubric.reduce((n, r) => n + Number(r.maxPoints || 0), 0) === Number(v.maxMarks), { path: ['rubric'], message: 'Rubric points must add up to the max marks' });

export default function AssessmentEditorPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const sections = useMySections();
  const create = useCreateAssessment();
  const initial = useMemo(
    () => ({
      title: '',
      type: 'assignment',
      sectionIds: [],
      instructions: '',
      maxMarks: '20',
      weight: '10',
      opensAt: istLocal(0, '09:00'),
      dueAt: istLocal(7, '23:59'),
      penaltyPerDay: '10',
      maxLateDays: '2',
      maxAttempts: '1',
      rubric: [
        { title: 'Correctness', description: '', maxPoints: '10' },
        { title: 'Approach & reasoning', description: '', maxPoints: '6' },
        { title: 'Presentation', description: '', maxPoints: '4' },
      ],
    }),
    [],
  );
  const form = useForm(schema, initial);
  const v = form.values;
  const [publishing, setPublishing] = useState(true);
  const rubricTotal = v.rubric.reduce((n, r) => n + (Number(r.maxPoints) || 0), 0);

  const setCriterion = (i, key, value) => form.setValue('rubric', v.rubric.map((r, j) => (j === i ? { ...r, [key]: value } : r)));

  const chosenCourses = new Set((sections.data ?? []).filter((s) => v.sectionIds.includes(s._id)).map((s) => s.course._id));

  const submit = (publish) =>
    form.handleSubmit(
      async (values) => {
        setPublishing(publish);
        await create.mutateAsync({
          title: values.title,
          type: values.type,
          sectionIds: values.sectionIds,
          instructions: values.instructions,
          maxMarks: values.maxMarks,
          weight: values.weight,
          opensAt: istToIso(values.opensAt),
          dueAt: istToIso(values.dueAt),
          latePolicy: { penaltyPerDay: values.penaltyPerDay, maxLateDays: values.maxLateDays },
          maxAttempts: values.maxAttempts,
          rubric: values.rubric,
          publish,
        });
        toast.success(publish ? 'Assessment published' : 'Draft saved', publish ? 'Students have been notified.' : undefined);
        navigate(PATHS.instructor.assessments);
      },
      (e) => toast.error('Couldn’t save assessment', e.message),
    )();

  return (
    <>
      <PageHeader title="New assessment" breadcrumbs={[{ label: 'Assessments', to: PATHS.instructor.assessments }, { label: 'New' }]} description="All times are in IST." />
      <QueryState query={sections} rows={4}>
        {(secs) => (
          <form className="layout-aside" onSubmit={(e) => { e.preventDefault(); submit(true); }} noValidate>
            <div className="stack" style={{ minWidth: 0 }}>
              <Card>
                <CardHeader title="Details" />
                <CardBody className="stack">
                  <TextField label="Title" placeholder="e.g. REST API mini project" {...form.field('title')} maxLength={120} />
                  <div className="grid-2">
                    <SelectField label="Type" options={ASSESSMENT_TYPES} {...form.field('type')} />
                    <TextField label="Max marks" type="number" min={1} {...form.field('maxMarks')} />
                  </div>
                  <TextArea label="Instructions" rows={7} placeholder="What should students do and submit?" {...form.field('instructions')} maxLength={5000} />
                  <fieldset style={{ border: 0, padding: 0 }}>
                    <legend className="small strong" style={{ marginBottom: 6 }}>Classes</legend>
                    <div className="stack-sm">
                      {secs.map((s) => {
                        const blocked = chosenCourses.size > 0 && !chosenCourses.has(s.course._id);
                        return (
                          <Checkbox
                            key={s._id}
                            label={`${s.course.code} · ${s.course.title} · Sec ${s.name} (${s.studentCount} students)`}
                            checked={v.sectionIds.includes(s._id)}
                            disabled={blocked}
                            onChange={(e) => form.setValue('sectionIds', e.target.checked ? [...v.sectionIds, s._id] : v.sectionIds.filter((x) => x !== s._id))}
                          />
                        );
                      })}
                    </div>
                    <span className="small muted">All chosen classes must belong to the same course.</span>
                    {form.errors.sectionIds && <div className="small danger-text" role="alert">{form.errors.sectionIds}</div>}
                  </fieldset>
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Rubric" subtitle={`${rubricTotal} of ${Number(v.maxMarks) || 0} marks allocated`} actions={<Button size="sm" icon="plus" onClick={() => form.setValue('rubric', [...v.rubric, { title: '', description: '', maxPoints: '1' }])}>Add criterion</Button>} />
                <CardBody className="stack">
                  {form.errors.rubric && <Banner tone="danger" compact>{form.errors.rubric}</Banner>}
                  {v.rubric.map((r, i) => (
                    <div key={i} className="row" style={{ alignItems: 'flex-start', gap: 10 }}>
                      <TextField aria-label={`Criterion ${i + 1} name`} placeholder="Criterion" value={r.title} onChange={(e) => setCriterion(i, 'title', e.target.value)} error={form.errors[`rubric.${i}.title`]} className="grow" />
                      <TextField aria-label={`Criterion ${i + 1} points`} type="number" min={1} value={r.maxPoints} onChange={(e) => setCriterion(i, 'maxPoints', e.target.value)} error={form.errors[`rubric.${i}.maxPoints`]} style={{ width: 90 }} />
                      <IconButton icon="trash" label={`Remove criterion ${i + 1}`} disabled={v.rubric.length === 1} onClick={() => form.setValue('rubric', v.rubric.filter((_, j) => j !== i))} />
                    </div>
                  ))}
                </CardBody>
              </Card>
            </div>
            <div className="stack" style={{ position: 'sticky', top: 80 }}>
              <Card>
                <CardHeader title="Schedule & policy" />
                <CardBody className="stack">
                  <TextField label="Opens" type="datetime-local" {...form.field('opensAt')} />
                  <TextField label="Due" type="datetime-local" {...form.field('dueAt')} />
                  <div className="grid-2">
                    <TextField label="Weight (% of internal)" type="number" min={0} max={100} {...form.field('weight')} />
                    <TextField label="Attempts" type="number" min={1} max={5} {...form.field('maxAttempts')} />
                  </div>
                  <div className="grid-2">
                    <TextField label="Late penalty / day (%)" type="number" min={0} max={100} {...form.field('penaltyPerDay')} />
                    <TextField label="Late window (days)" type="number" min={0} max={14} {...form.field('maxLateDays')} />
                  </div>
                  <p className="small muted">Students can submit late for the late window, then submissions close automatically.</p>
                </CardBody>
              </Card>
              <div className="row">
                <Button fullWidth onClick={() => submit(false)} loading={form.submitting && !publishing} disabled={form.submitting}>
                  Save as draft
                </Button>
                <Button fullWidth type="submit" variant="primary" icon="send" loading={form.submitting && publishing} disabled={form.submitting}>
                  Publish
                </Button>
              </div>
            </div>
          </form>
        )}
      </QueryState>
    </>
  );
}
