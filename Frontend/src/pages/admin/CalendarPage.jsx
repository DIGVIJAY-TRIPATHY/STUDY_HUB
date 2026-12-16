import { useState } from 'react';
import { z } from 'zod';
import { Badge, Button, Card, CardHeader, EmptyState, IconButton, Modal, QueryState, SelectField, TextArea, TextField, useToast } from '@/components/ui';
import { ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCalendar, useCreateEvent, useDeleteEvent } from '@/queries';
import { useForm } from '@/hooks/useForm';
import { formatDate } from '@/lib/format';

const TYPES = [
  { value: 'academic', label: 'Academic' },
  { value: 'exam', label: 'Exam' },
  { value: 'deadline', label: 'Deadline' },
  { value: 'holiday', label: 'Holiday' },
  { value: 'event', label: 'Event' },
];
const TONE = { exam: 'danger', deadline: 'warning', holiday: 'success', academic: 'info', event: 'brand' };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

const schema = z
  .object({
    title: z.string().trim().min(3, 'Add a title').max(120),
    type: z.string().min(1),
    startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'),
    endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'),
    description: z.string().max(300),
  })
  .refine((v) => v.endsOn >= v.startsOn, { path: ['endsOn'], message: 'Must be on or after the start date' });

export default function CalendarPage() {
  const toast = useToast();
  const q = useCalendar({});
  const create = useCreateEvent();
  const del = useDeleteEvent();
  const [open, setOpen] = useState(false);
  const initial = { title: '', type: 'academic', startsOn: today(), endsOn: today(), description: '' };
  const form = useForm(schema, initial);

  const close = () => {
    setOpen(false);
    form.reset(initial);
  };
  const onSubmit = form.handleSubmit(
    async (v) => {
      await create.mutateAsync(v);
      toast.success('Event added');
      close();
    },
    (e) => toast.error('Couldn’t add event', e.message),
  );

  const t = today();
  return (
    <>
      <PageHeader title="Academic calendar" breadcrumbs={[{ label: 'Administration' }, { label: 'Academic calendar' }]} description="Visible to every student and instructor" actions={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>Add event</Button>} />
      <Card clip>
        <CardHeader title="Events" />
        <QueryState query={q} rows={6}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState icon="calendar" title="No events" />
            ) : (
              list.map((e) => (
                <ListItem
                  key={e._id}
                  wrap
                  leading={<span className="num strong small" style={{ width: 120, color: e.endsOn < t ? 'var(--c-subtle)' : 'var(--c-ink)' }}>{formatDate(e.startsOn)}{e.endsOn !== e.startsOn && <span className="muted"> → {formatDate(e.endsOn)}</span>}</span>}
                  title={e.title}
                  subtitle={e.description}
                  trailing={
                    <span className="row" style={{ gap: 6 }}>
                      <Badge tone={TONE[e.type]} dot={false}>{TYPES.find((x) => x.value === e.type)?.label ?? e.type}</Badge>
                      <IconButton icon="trash" size="sm" label={`Delete ${e.title}`} disabled={del.isPending} onClick={() => del.mutate(e._id, { onSuccess: () => toast.success('Event removed'), onError: (err) => toast.error('Couldn’t remove', err.message) })} />
                    </span>
                  }
                />
              ))
            )
          }
        </QueryState>
      </Card>
      <Modal open={open} onClose={close} title="Add event" footer={<><Button onClick={close}>Cancel</Button><Button type="submit" form="event-form" variant="primary" loading={form.submitting}>Add</Button></>}>
        <form id="event-form" className="stack" onSubmit={onSubmit} noValidate>
          <TextField label="Title" {...form.field('title')} />
          <SelectField label="Type" options={TYPES} {...form.field('type')} />
          <div className="grid-2">
            <TextField label="Starts" type="date" {...form.field('startsOn')} />
            <TextField label="Ends" type="date" {...form.field('endsOn')} />
          </div>
          <TextArea label="Description" optional rows={3} {...form.field('description')} />
        </form>
      </Modal>
    </>
  );
}
