import { useState } from 'react';
import { Button, Card, CardHeader, CourseCode, DataTable, Dropzone, EmptyState, IconButton, Modal, Pagination, ProgressBar, QueryState, SelectField, TextField, useToast } from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { RESOURCE_META, resourceDetail, useOpenResource } from '@/components/common/resources';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDeleteResource, useMySections, useResources, useUploadResource } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { UPLOAD } from '@/config/constants';
import { formatBytes, formatDate } from '@/lib/format';

function UploadDialog({ open, onClose }) {
  const toast = useToast();
  const sections = useMySections();
  const upload = useUploadResource();
  const [title, setTitle] = useState('');
  const [type, setType] = useState('pdf');
  const [sectionId, setSectionId] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [errors, setErrors] = useState({});

  const reset = () => {
    setTitle('');
    setType('pdf');
    setUrl('');
    setFile(null);
    setProgress(null);
    setErrors({});
  };

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!title.trim()) errs.title = 'Add a title';
    const sec = sectionId || sections.data?.[0]?._id;
    if (!sec) errs.sectionId = 'Choose a class';
    if (type === 'link' && !/^https?:\/\/\S+$/i.test(url)) errs.url = 'Enter a full URL starting with https://';
    if (type !== 'link' && !file) errs.file = 'Attach a file';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const fd = new FormData();
    fd.append('title', title.trim());
    fd.append('type', type);
    fd.append('sectionId', sec);
    if (type === 'link') fd.append('url', url.trim());
    else fd.append('file', file);
    setProgress(0);
    upload.mutate(
      { formData: fd, onProgress: setProgress },
      {
        onSuccess: () => {
          toast.success('Resource shared', 'Students in this class have been notified.');
          reset();
          onClose();
        },
        onError: (err) => {
          setProgress(null);
          setErrors(err.fieldErrors ?? {});
          toast.error('Upload failed', err.message);
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={() => { reset(); onClose(); }}
      title="Share a resource"
      footer={
        <>
          <Button onClick={() => { reset(); onClose(); }}>Cancel</Button>
          <Button type="submit" form="resource-form" variant="primary" icon="upload" loading={upload.isPending}>Share</Button>
        </>
      }
    >
      <form id="resource-form" className="stack" onSubmit={submit} noValidate>
        <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={150} />
        <div className="grid-2">
          <SelectField label="Class" value={sectionId || sections.data?.[0]?._id || ''} onChange={(e) => setSectionId(e.target.value)} error={errors.sectionId} options={(sections.data ?? []).map((s) => ({ value: s._id, label: `${s.course.code} · Sec ${s.name}` }))} />
          <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value)} options={Object.entries(RESOURCE_META).map(([value, m]) => ({ value, label: m.label }))} />
        </div>
        {type === 'link' ? (
          <TextField label="URL" type="url" value={url} onChange={(e) => setUrl(e.target.value)} error={errors.url} placeholder="https://" />
        ) : (
          <div className="stack-sm">
            <Dropzone multiple={false} accept={UPLOAD.resourceTypes} maxSizeMb={UPLOAD.maxSizeMb} onFiles={(f) => setFile(f[0])} onReject={(m) => toast.error('File not added', m)} />
            {file && <span className="small">{file.name} · {formatBytes(file.size)}</span>}
            {errors.file && <span className="small danger-text" role="alert">{errors.file}</span>}
            {progress !== null && <ProgressBar value={progress} label="Upload progress" />}
          </div>
        )}
      </form>
    </Modal>
  );
}

export default function ManageResourcesPage() {
  const toast = useToast();
  const [page, setPage] = useUrlState('page', '1');
  const [scope, setScope] = useUrlState('scope', 'mine');
  const q = useResources({ scope, page: Number(page) || 1 });
  const del = useDeleteResource();
  const open = useOpenResource();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const isMobile = useIsMobile();
  const rowActions = (r) => (
    <span className="row" style={{ justifyContent: 'flex-end', gap: 2 }}>
      <IconButton icon={r.isExternal ? 'external' : 'download'} label={`Open ${r.title}`} size="sm" onClick={() => open(r)} />
      {r.canDelete && <IconButton icon="trash" label={`Delete ${r.title}`} size="sm" onClick={() => setToDelete(r)} />}
    </span>
  );

  return (
    <>
      <PageHeader
        title="Resources"
        breadcrumbs={[{ label: 'Teaching' }, { label: 'Resources' }]}
        description="Notes, recordings, papers and links shared with your classes"
        actions={<Button variant="primary" icon="upload" onClick={() => setUploadOpen(true)}>Share resource</Button>}
      />
      <Card clip>
        <CardHeader
          title={scope === 'mine' ? 'Shared by you' : 'All resources in your classes'}
          actions={<Button size="sm" variant="ghost" onClick={() => setScope(scope === 'mine' ? 'all' : 'mine')}>{scope === 'mine' ? 'Show all' : 'Show mine'}</Button>}
        />
        <QueryState query={q} rows={6}>
          {(d) =>
            d.docs.length === 0 ? (
              <EmptyState icon="folder" title="Nothing shared yet" description="Share notes, recordings or links with your classes." action={<Button variant="primary" icon="upload" onClick={() => setUploadOpen(true)}>Share resource</Button>} />
            ) : (
              <>
                {isMobile ? (
                  d.docs.map((r) => (
                    <ListItem key={r._id} leading={<IconTile icon={RESOURCE_META[r.type].icon} tone={RESOURCE_META[r.type].tone} />} title={r.title} subtitle={`${r.course.code} · ${resourceDetail(r)}`} trailing={rowActions(r)} />
                  ))
                ) : (
                <DataTable
                  caption="Resources"
                  rows={d.docs}
                  columns={[
                    { key: 'title', header: 'Title', render: (r) => (<span className="row"><IconTile icon={RESOURCE_META[r.type].icon} tone={RESOURCE_META[r.type].tone} size={32} /><span><span className="strong" style={{ display: 'block' }}>{r.title}</span><span className="small muted">{resourceDetail(r)}</span></span></span>) },
                    { key: 'course', header: 'Course', render: (r) => <CourseCode code={r.course.code} /> },
                    { key: 'date', header: 'Added', nowrap: true, render: (r) => formatDate(r.createdAt) },
                    {
                      key: 'actions',
                      header: <span className="sr-only">Actions</span>,
                      align: 'right',
                      render: rowActions,
                    },
                  ]}
                />
                )}
                <Pagination page={d.page} totalPages={d.totalPages} totalDocs={d.totalDocs} limit={d.limit} onChange={(p) => setPage(String(p))} />
              </>
            )
          }
        </QueryState>
      </Card>
      <UploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} />
      <Modal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Delete this resource?"
        description="Students will lose access to it."
        size="sm"
        footer={
          <>
            <Button onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="dangerSolid" loading={del.isPending} onClick={() => del.mutate(toDelete._id, { onSuccess: () => { toast.success('Resource deleted'); setToDelete(null); }, onError: (e) => toast.error('Couldn’t delete', e.message) })}>Delete</Button>
          </>
        }
      >
        <p className="strong">{toDelete?.title}</p>
      </Modal>
    </>
  );
}
