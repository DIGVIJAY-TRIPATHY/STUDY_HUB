import { useState } from 'react';
import { z } from 'zod';
import { Badge, Banner, Button, Card, Checkbox, CourseCode, DataTable, EmptyState, FilterSelect, IconButton, Modal, Pagination, ProgressBar, QueryState, SearchInput, Spinner, TextField, useToast } from '@/components/ui';
import { ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCreateCourse, useSections, useUpdateSection, useUsers } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { useDebounce } from '@/hooks/useDebounce';
import { useForm } from '@/hooks/useForm';
import { useIsMobile } from '@/hooks/useMediaQuery';

const STATUS = {
  ok: ['success', 'OK'],
  no_instructor: ['warning', 'Needs instructor'],
  over_capacity: ['danger', 'Over capacity'],
  draft: ['neutral', 'Draft'],
};

function EditSectionDialog({ row, onClose }) {
  const toast = useToast();
  const update = useUpdateSection();
  const instructors = useUsers({ role: 'instructor', status: 'active', limit: 100 });
  const [ids, setIds] = useState(() => row.instructors.map((i) => i._id));
  const [capacity, setCapacity] = useState(String(row.capacity));
  const [publish, setPublish] = useState(false);
  const [errors, setErrors] = useState({});

  const save = () =>
    update.mutate(
      { id: row._id, instructorIds: ids, capacity: Number(capacity), ...(publish ? { publishCourse: true } : {}) },
      {
        onSuccess: () => {
          toast.success('Section updated');
          onClose();
        },
        onError: (e) => {
          setErrors(e.fieldErrors ?? {});
          toast.error('Couldn’t update section', e.message);
        },
      },
    );

  return (
    <Modal
      open
      onClose={onClose}
      title={`${row.course.code} · Section ${row.name}`}
      description={`${row.course.title} · ${row.enrolled} enrolled`}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={update.isPending} onClick={save}>Save</Button>
        </>
      }
    >
      <div className="stack">
        <fieldset style={{ border: 0, padding: 0 }}>
          <legend className="small strong" style={{ marginBottom: 6 }}>Instructors</legend>
          {instructors.isPending ? (
            <Spinner />
          ) : (
            <div className="stack-sm" style={{ maxHeight: 220, overflowY: 'auto' }}>
              {(instructors.data?.docs ?? []).map((u) => (
                <Checkbox key={u._id} label={`${u.fullName} · ${u.department ?? '—'}`} checked={ids.includes(u._id)} onChange={(e) => setIds(e.target.checked ? [...ids, u._id] : ids.filter((x) => x !== u._id))} />
              ))}
            </div>
          )}
          {errors.instructorIds && <span className="small danger-text">{errors.instructorIds}</span>}
        </fieldset>
        <TextField label="Capacity" type="number" min={1} max={500} value={capacity} onChange={(e) => setCapacity(e.target.value)} error={errors.capacity} hint={Number(capacity) < row.enrolled ? `Below current enrolment (${row.enrolled}).` : undefined} />
        {row.course.status === 'draft' && <Checkbox label="Publish this course" checked={publish} onChange={(e) => setPublish(e.target.checked)} />}
      </div>
    </Modal>
  );
}

const courseSchema = z.object({
  code: z.string().trim().regex(/^[A-Za-z]{2,4}\d{3}$/, 'Use a code like CS305'),
  title: z.string().trim().min(3, 'Add a title').max(120),
  credits: z.coerce.number().int().min(1).max(6, 'Credits must be 1–6'),
  department: z.string().trim().min(2, 'Add a department'),
  capacity: z.coerce.number().int().min(1).max(500),
});
const COURSE_INITIAL = { code: '', title: '', credits: '3', department: '', capacity: '60' };

function NewCourseDialog({ open, onClose }) {
  const toast = useToast();
  const create = useCreateCourse();
  const form = useForm(courseSchema, COURSE_INITIAL);
  const close = () => {
    form.reset(COURSE_INITIAL);
    onClose();
  };
  const onSubmit = form.handleSubmit(
    async (v) => {
      await create.mutateAsync({ ...v, code: v.code.toUpperCase() });
      toast.success('Course created', 'It starts as a draft with section A. Assign an instructor to publish it.');
      close();
    },
    (e) => toast.error('Couldn’t create course', e.message),
  );
  return (
    <Modal
      open={open}
      onClose={close}
      title="New course"
      footer={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" form="course-form" variant="primary" loading={form.submitting}>Create</Button>
        </>
      }
    >
      <form id="course-form" className="stack" onSubmit={onSubmit} noValidate>
        <div className="grid-2">
          <TextField label="Code" placeholder="CS305" {...form.field('code')} />
          <TextField label="Credits" type="number" min={1} max={6} {...form.field('credits')} />
        </div>
        <TextField label="Title" {...form.field('title')} />
        <div className="grid-2">
          <TextField label="Department" placeholder="CSE" {...form.field('department')} />
          <TextField label="Section A capacity" type="number" min={1} {...form.field('capacity')} />
        </div>
      </form>
    </Modal>
  );
}

export default function CoursesSectionsPage() {
  const isMobile = useIsMobile();
  const [search, setSearch] = useUrlState('q', '');
  const [status, setStatus] = useUrlState('status', '');
  const [dept, setDept] = useUrlState('department', '');
  const [page, setPage] = useUrlState('page', '1');
  const debounced = useDebounce(search, 300);
  const q = useSections({ search: debounced || undefined, status: status || undefined, department: dept || undefined, page: Number(page) || 1 });
  const [editing, setEditing] = useState(null);
  const [newOpen, setNewOpen] = useState(false);

  const edit = (r) => !r.courseOnly && setEditing(r);
  const statusBadge = (r) => <Badge tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Badge>;

  return (
    <>
      <PageHeader
        title="Courses & sections"
        breadcrumbs={[{ label: 'Administration' }, { label: 'Courses & sections' }]}
        description="Current term · assign instructors, manage capacity and publish courses"
        actions={<Button variant="primary" icon="plus" onClick={() => setNewOpen(true)}>New course</Button>}
      />
      {q.data?.attentionCount > 0 && status !== 'attention' && (
        <div style={{ marginBottom: 12 }}>
          <Banner tone="warning" action={<Button size="sm" onClick={() => setStatus('attention')}>Show only these</Button>}>
            <strong>{q.data.attentionCount} sections need attention.</strong> Students in sections without an instructor can’t see course content.
          </Banner>
        </div>
      )}
      <div className="row wrap" style={{ marginBottom: 12 }}>
        <SearchInput label="Search courses" placeholder="Code or title" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 'min(280px, 100%)' }} />
        <FilterSelect label="Department" value={dept} onChange={(e) => setDept(e.target.value)} options={[{ value: '', label: 'All departments' }, ...(q.data?.departments ?? []).map((d) => ({ value: d, label: d }))]} />
        <FilterSelect label="Status" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'All statuses' }, { value: 'attention', label: 'Needs attention' }, ...Object.entries(STATUS).map(([value, [, label]]) => ({ value, label }))]} />
      </div>
      <Card clip>
        <QueryState query={q} rows={8}>
          {(d) =>
            d.docs.length === 0 ? (
              <EmptyState icon="book" title="No courses match" />
            ) : (
              <>
                {isMobile ? (
                  d.docs.map((r) => (
                    <ListItem key={r._id} onClick={r.courseOnly ? undefined : () => edit(r)} title={<span className="row" style={{ gap: 8 }}><CourseCode code={r.course.code} /><span className="truncate">{r.course.title}</span></span>} subtitle={`Sec ${r.name} · ${r.instructors.map((i) => i.fullName).join(', ') || 'No instructor'} · ${r.enrolled}/${r.capacity}`}>
                      <div style={{ marginTop: 6 }}>{statusBadge(r)}</div>
                    </ListItem>
                  ))
                ) : (
                  <DataTable
                    caption="Courses and sections"
                    rows={d.docs}
                    columns={[
                      { key: 'code', header: 'Code', render: (r) => <CourseCode code={r.course.code} /> },
                      { key: 'course', header: 'Course', render: (r) => (<><div className="strong">{r.course.title}</div><div className="small muted">{r.course.department} · {r.course.credits} credits</div></>) },
                      { key: 'sec', header: 'Section', render: (r) => r.name },
                      { key: 'ins', header: 'Instructor(s)', render: (r) => (r.instructors.length ? r.instructors.map((i) => i.fullName).join(', ') : <span className="danger-text strong">Unassigned</span>) },
                      { key: 'cap', header: 'Enrolled / capacity', render: (r) => (r.courseOnly ? '—' : <span className="row" style={{ gap: 8 }}><span style={{ width: 80 }}><ProgressBar value={Math.min(r.enrolled, r.capacity)} max={r.capacity || 1} tone={r.enrolled > r.capacity ? 'danger' : 'brand'} height={5} label="Capacity" /></span><span className="num small">{r.enrolled}/{r.capacity}</span></span>) },
                      { key: 'status', header: 'Status', render: statusBadge },
                      { key: 'edit', header: <span className="sr-only">Edit</span>, align: 'right', render: (r) => (r.courseOnly ? null : <IconButton icon="edit" label={`Edit ${r.course.code} section ${r.name}`} size="sm" onClick={() => edit(r)} />) },
                    ]}
                  />
                )}
                <Pagination page={d.page} totalPages={d.totalPages} totalDocs={d.totalDocs} limit={d.limit} onChange={(p) => setPage(String(p))} />
              </>
            )
          }
        </QueryState>
      </Card>
      {editing && <EditSectionDialog row={editing} onClose={() => setEditing(null)} />}
      <NewCourseDialog open={newOpen} onClose={() => setNewOpen(false)} />
    </>
  );
}
