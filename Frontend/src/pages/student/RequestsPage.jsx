import { useState } from 'react';
import { z } from 'zod';
import { Badge, Button, Card, CardHeader, EmptyState, Modal, QueryState, SelectField, TextField, useToast } from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useCreateRequest, useMyRequests } from '@/queries';
import { useForm } from '@/hooks/useForm';
import { REQUEST_TYPES } from '@/config/constants';
import { formatDate } from '@/lib/format';

const STATUS = { submitted: ['neutral', 'Submitted'], in_review: ['info', 'In review'], ready: ['success', 'Ready to collect'], rejected: ['danger', 'Rejected'] };
const LABEL = Object.fromEntries(REQUEST_TYPES.map((t) => [t.value, t.label]));

const schema = z.object({
  type: z.string().min(1, 'Choose a request type'),
  purpose: z.string().trim().min(3, 'Tell us why you need it').max(200, 'Keep it under 200 characters'),
  copies: z.coerce.number().int().min(1, 'At least 1').max(5, 'At most 5'),
});
const INITIAL = { type: '', purpose: '', copies: '1' };

export default function RequestsPage() {
  const q = useMyRequests();
  const create = useCreateRequest();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const form = useForm(schema, INITIAL);

  const close = () => {
    setOpen(false);
    form.reset(INITIAL);
  };
  const onSubmit = form.handleSubmit(
    async (values) => {
      await create.mutateAsync(values);
      toast.success('Request submitted', 'You’ll be notified when it’s ready.');
      close();
    },
    (e) => toast.error('Couldn’t submit request', e.message),
  );

  return (
    <>
      <PageHeader
        title="Certificates & requests"
        breadcrumbs={[{ label: 'Campus services' }, { label: 'Certificates & requests' }]}
        description="Request bonafide certificates, transcripts and other documents"
        actions={<Button variant="primary" icon="plus" onClick={() => setOpen(true)}>New request</Button>}
      />
      <Card clip>
        <CardHeader title="Your requests" />
        <QueryState query={q} rows={3}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState icon="file" title="No requests yet" description="Requests you make will be tracked here." />
            ) : (
              list.map((r) => (
                <ListItem
                  key={r._id}
                  leading={<IconTile icon="file" tone={r.status === 'ready' ? 'success' : 'neutral'} />}
                  title={LABEL[r.type] ?? r.type}
                  subtitle={`${r.purpose} · ${r.copies} ${r.copies === 1 ? 'copy' : 'copies'} · requested ${formatDate(r.createdAt)}`}
                  trailing={<Badge tone={STATUS[r.status][0]}>{STATUS[r.status][1]}</Badge>}
                />
              ))
            )
          }
        </QueryState>
      </Card>
      <Modal
        open={open}
        onClose={close}
        title="New request"
        footer={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" type="submit" form="request-form" loading={form.submitting}>
              Submit request
            </Button>
          </>
        }
      >
        <form id="request-form" onSubmit={onSubmit} className="stack" noValidate>
          <SelectField label="Document" placeholder="Choose…" options={REQUEST_TYPES} {...form.field('type')} />
          <TextField label="Purpose" placeholder="e.g. Internship application" {...form.field('purpose')} />
          <TextField label="Copies" type="number" min={1} max={5} {...form.field('copies')} />
        </form>
      </Modal>
    </>
  );
}
