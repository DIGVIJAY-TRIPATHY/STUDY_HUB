import { useState } from 'react';
import { z } from 'zod';
import {
  Badge, Button, Card, CardBody, CardHeader, Checkbox, EmptyState, IconButton, Modal, QueryState, SelectField, TextArea, TextField, useToast,
} from '@/components/ui';
import { ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuthoredNotices, useCreateNotice, useDeleteNotice, useMySections } from '@/queries';
import { useAuth } from '@/context/AuthContext';
import { useForm } from '@/hooks/useForm';
import { NOTICE_CATEGORIES } from '@/config/constants';
import { formatRelative } from '@/lib/format';

const schema = z
  .object({
    title: z.string().trim().min(3, 'Add a clear title').max(150, 'Keep the title under 150 characters'),
    body: z.string().trim().min(10, 'Write the message').max(5000, 'Keep it under 5000 characters'),
    category: z.string().min(1, 'Choose a category'),
    audienceType: z.enum(['all', 'student', 'instructor', 'section']),
    sections: z.array(z.string()),
    requiresAck: z.boolean(),
    pinned: z.boolean(),
  })
  .refine((v) => v.audienceType !== 'section' || v.sections.length > 0, { path: ['sections'], message: 'Choose at least one class' });

function Composer({ isAdmin }) {
  const toast = useToast();
  const create = useCreateNotice();
  const sections = useMySections({ enabled: !isAdmin });
  const initial = { title: '', body: '', category: isAdmin ? 'academic' : 'course', audienceType: isAdmin ? 'student' : 'section', sections: [], requiresAck: false, pinned: false };
  const form = useForm(schema, initial);
  const v = form.values;

  const onSubmit = form.handleSubmit(
    async (values) => {
      const audience = values.audienceType === 'section' ? { type: 'section', sections: values.sections } : values.audienceType === 'all' ? { type: 'all' } : { type: 'role', role: values.audienceType };
      await create.mutateAsync({ title: values.title, body: values.body, category: values.category, audience, requiresAck: values.requiresAck, pinned: values.pinned });
      toast.success('Notice posted', 'Recipients have been notified.');
      form.reset(initial);
    },
    (e) => toast.error('Couldn’t post notice', e.message),
  );

  const audienceOptions = isAdmin
    ? [
        { value: 'all', label: 'Everyone' },
        { value: 'student', label: 'All students' },
        { value: 'instructor', label: 'All instructors' },
      ]
    : [{ value: 'section', label: 'My classes' }];

  return (
    <Card>
      <CardHeader title="New notice" />
      <CardBody>
        <form className="stack" onSubmit={onSubmit} noValidate>
          <TextField label="Title" {...form.field('title')} maxLength={150} />
          <TextArea label="Message" rows={6} {...form.field('body')} maxLength={5000} />
          <div className="grid-2">
            <SelectField label="Category" options={NOTICE_CATEGORIES} {...form.field('category')} />
            <SelectField label="Audience" options={audienceOptions} {...form.field('audienceType')} />
          </div>
          {v.audienceType === 'section' && (
            <fieldset style={{ border: 0, padding: 0 }}>
              <legend className="small strong" style={{ marginBottom: 6 }}>
                Classes
              </legend>
              {sections.isPending ? (
                <span className="small muted">Loading classes…</span>
              ) : (
                <div className="stack-sm">
                  {(sections.data ?? []).map((s) => (
                    <Checkbox
                      key={s._id}
                      label={`${s.course.code} · ${s.course.title} · Sec ${s.name} (${s.studentCount})`}
                      checked={v.sections.includes(s._id)}
                      onChange={(e) => form.setValue('sections', e.target.checked ? [...v.sections, s._id] : v.sections.filter((x) => x !== s._id))}
                    />
                  ))}
                </div>
              )}
              {form.errors.sections && (
                <span className="small danger-text" role="alert">
                  {form.errors.sections}
                </span>
              )}
            </fieldset>
          )}
          <Checkbox label="Require recipients to acknowledge" checked={v.requiresAck} onChange={(e) => form.setValue('requiresAck', e.target.checked)} />
          {isAdmin && <Checkbox label="Pin to the top of notices" checked={v.pinned} onChange={(e) => form.setValue('pinned', e.target.checked)} />}
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" icon="send" loading={form.submitting}>
              Post notice
            </Button>
          </div>
        </form>
      </CardBody>
    </Card>
  );
}

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const q = useAuthoredNotices();
  const del = useDeleteNotice();
  const toast = useToast();
  const [toDelete, setToDelete] = useState(null);

  return (
    <>
      <PageHeader title="Announcements" breadcrumbs={[{ label: isAdmin ? 'Administration' : 'Teaching' }, { label: 'Announcements' }]} description={isAdmin ? 'Post notices to students, staff or specific classes' : 'Post notices to your classes'} />
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <Composer isAdmin={isAdmin} />
        <Card clip>
          <CardHeader title={isAdmin ? 'All notices' : 'Your notices'} />
          <QueryState query={q} rows={4}>
            {(list) =>
              list.length === 0 ? (
                <EmptyState icon="megaphone" title="No notices yet" description="Notices you post will appear here with read receipts." />
              ) : (
                list.map((n) => (
                  <ListItem
                    key={n._id}
                    wrap
                    title={n.title}
                    subtitle={`${n.audienceLabel} · ${formatRelative(n.createdAt)}${isAdmin ? ` · ${n.author?.label}` : ''}`}
                    trailing={n.canDelete && <IconButton icon="trash" label={`Delete ${n.title}`} size="sm" onClick={() => setToDelete(n)} />}
                  >
                    <div className="row wrap" style={{ gap: 6, marginTop: 6 }}>
                      <Badge dot={false}>
                        Read {n.readCount}/{n.audienceCount}
                      </Badge>
                      {n.requiresAck && (
                        <Badge tone={n.ackCount >= n.audienceCount ? 'success' : 'warning'} dot={false}>
                          Acknowledged {n.ackCount}/{n.audienceCount}
                        </Badge>
                      )}
                      {n.pinned && <Badge tone="info" dot={false}>Pinned</Badge>}
                    </div>
                  </ListItem>
                ))
              )
            }
          </QueryState>
        </Card>
      </div>
      <Modal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Delete this notice?"
        description="Recipients will no longer see it. This can’t be undone."
        size="sm"
        footer={
          <>
            <Button onClick={() => setToDelete(null)}>Cancel</Button>
            <Button
              variant="dangerSolid"
              loading={del.isPending}
              onClick={() =>
                del.mutate(toDelete._id, {
                  onSuccess: () => {
                    toast.success('Notice deleted');
                    setToDelete(null);
                  },
                  onError: (e) => toast.error('Couldn’t delete', e.message),
                })
              }
            >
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
