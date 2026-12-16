import { useState } from 'react';
import { Avatar, Badge, Banner, Button, Card, Checkbox, DataTable, EmptyState, FilterSelect, IconButton, Menu, Modal, Pagination, QueryState, SearchInput, SelectField, Tabs, TextArea, TextField, useToast } from '@/components/ui';
import { ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useInviteUsers, useSetUserStatus, useUpdateUser, useUserCounts, useUsers } from '@/queries';
import { useAuth } from '@/context/AuthContext';
import { useUrlState } from '@/hooks/useUrlState';
import { useDebounce } from '@/hooks/useDebounce';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { ROLE_LABEL } from '@/config/constants';
import { formatRelative } from '@/lib/format';

const STATUS_TONE = { active: 'success', invited: 'info', suspended: 'danger' };
const STATUS_LABEL = { active: 'Active', invited: 'Invited', suspended: 'Suspended' };
const ROLE_OPTIONS = [
  { value: 'student', label: 'Student' },
  { value: 'instructor', label: 'Instructor' },
  { value: 'admin', label: 'Admin' },
];

/** Parses "Name, email, role, department" lines (CSV paste). */
function parseInviteLines(text, defaultRole, defaultDept) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [a, b, role, department] = line.split(/[,\t]/).map((x) => x?.trim());
      const email = [a, b].find((x) => x && x.includes('@')) ?? '';
      const fullName = [a, b].find((x) => x && !x.includes('@')) ?? '';
      return { fullName, email, role: (role || defaultRole).toLowerCase(), department: department || defaultDept };
    });
}

function InviteDialog({ open, onClose }) {
  const toast = useToast();
  const invite = useInviteUsers();
  const [text, setText] = useState('');
  const [role, setRole] = useState('student');
  const [dept, setDept] = useState('');
  const [result, setResult] = useState(null);
  const rows = parseInviteLines(text, role, dept);

  const close = () => {
    setText('');
    setResult(null);
    onClose();
  };
  const submit = () =>
    invite.mutate(rows, {
      onSuccess: (r) => {
        setResult(r);
        if (r.created.length) toast.success(`${r.created.length} invited`, 'They can sign in with Google using these Gmail addresses.');
        if (!r.skipped.length) close();
      },
      onError: (e) => toast.error('Couldn’t invite', e.message),
    });

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Invite users"
      description="One person per line: Name, email, role, department. Role and department fall back to the defaults below."
      footer={
        <>
          <Button onClick={close}>{result ? 'Done' : 'Cancel'}</Button>
          <Button variant="primary" icon="send" disabled={rows.length === 0} loading={invite.isPending} onClick={submit}>
            Invite {rows.length || ''}
          </Button>
        </>
      }
    >
      <div className="stack">
        <div className="grid-2">
          <SelectField label="Default role" value={role} onChange={(e) => setRole(e.target.value)} options={ROLE_OPTIONS} />
          <TextField label="Default department" value={dept} onChange={(e) => setDept(e.target.value)} placeholder="e.g. CSE" />
        </div>
        <TextArea label="People" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={'Aarav Mehta, aarav.mehta@gmail.com, student, CSE\nDr. Kavita Rao, kavita.rao@gmail.com, instructor, Mathematics'} />
        {result?.skipped.length > 0 && (
          <Banner tone="warning" title={`${result.skipped.length} skipped:`}>
            {result.skipped.map((s) => `${s.email || `row ${s.row}`} — ${s.reason}`).join('; ')}
          </Banner>
        )}
      </div>
    </Modal>
  );
}

function EditUserDialog({ user, onClose }) {
  const toast = useToast();
  const update = useUpdateUser();
  const [role, setRole] = useState(user?.role ?? 'student');
  const [department, setDepartment] = useState(user?.department ?? '');
  if (!user) return null;
  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${user.fullName}`}
      description={user.email}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={update.isPending} onClick={() => update.mutate({ id: user._id, role, department }, { onSuccess: () => { toast.success('User updated'); onClose(); }, onError: (e) => toast.error('Couldn’t update user', e.message) })}>
            Save
          </Button>
        </>
      }
    >
      <div className="stack">
        <SelectField label="Role" value={role} onChange={(e) => setRole(e.target.value)} options={ROLE_OPTIONS} hint="Role changes take effect at the user’s next request." />
        <TextField label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} />
      </div>
    </Modal>
  );
}

function StatusDialog({ target, onClose, onDone }) {
  const toast = useToast();
  const setStatus = useSetUserStatus();
  const [reason, setReason] = useState('');
  if (!target) return null;
  const suspending = target.status === 'suspended';
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={suspending ? `Suspend ${target.ids.length === 1 ? target.label : `${target.ids.length} users`}?` : `Reactivate ${target.ids.length === 1 ? target.label : `${target.ids.length} users`}?`}
      description={suspending ? 'They’ll be signed out and can’t sign in until reactivated. Their academic records are kept.' : 'They’ll be able to sign in again.'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant={suspending ? 'dangerSolid' : 'primary'}
            disabled={suspending && !reason.trim()}
            loading={setStatus.isPending}
            onClick={() =>
              setStatus.mutate(
                { ids: target.ids, status: target.status, reason: reason.trim() || undefined },
                { onSuccess: () => { toast.success(suspending ? 'Suspended' : 'Reactivated'); onDone(); }, onError: (e) => toast.error('Couldn’t update status', e.message) },
              )
            }
          >
            {suspending ? 'Suspend' : 'Reactivate'}
          </Button>
        </>
      }
    >
      {suspending && <TextArea label="Reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} hint="Recorded in the audit log." />}
    </Modal>
  );
}

export default function UsersPage() {
  const isMobile = useIsMobile();
  const { user: me } = useAuth();
  const [status, setStatus] = useUrlState('status', '');
  const [role, setRole] = useUrlState('role', '');
  const [dept, setDept] = useUrlState('department', '');
  const [search, setSearch] = useUrlState('q', '');
  const [page, setPage] = useUrlState('page', '1');
  const debounced = useDebounce(search, 300);
  const counts = useUserCounts();
  const q = useUsers({ status: status || undefined, role: role || undefined, department: dept || undefined, search: debounced || undefined, page: Number(page) || 1, limit: 20 });
  const [selected, setSelected] = useState(() => new Set());
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);

  const docs = q.data?.docs ?? [];
  const selectable = docs.filter((u) => u._id !== me._id);
  const allSelected = selectable.length > 0 && selectable.every((u) => selected.has(u._id));
  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(selectable.map((u) => u._id)));

  const rowMenu = (u) =>
    u._id === me._id ? null : (
      <Menu
        trigger={(p) => <IconButton icon="more" label={`Actions for ${u.fullName}`} size="sm" {...p} />}
        items={[
          { label: 'Edit role & department', icon: 'edit', onSelect: () => setEditing(u) },
          u.status === 'suspended'
            ? { label: 'Reactivate', icon: 'refresh', onSelect: () => setStatusTarget({ ids: [u._id], status: 'active', label: u.fullName }) }
            : { label: 'Suspend', icon: 'lock', danger: true, onSelect: () => setStatusTarget({ ids: [u._id], status: 'suspended', label: u.fullName }) },
        ]}
      />
    );

  return (
    <>
      <PageHeader
        title="Users & roles"
        breadcrumbs={[{ label: 'Administration' }, { label: 'Users & roles' }]}
        description="People sign in with Google. Add their Gmail address here first — unregistered accounts are refused."
        actions={<Button variant="primary" icon="user-plus" onClick={() => setInviteOpen(true)}>Invite users</Button>}
      />
      <Tabs
        value={status}
        onChange={(v) => { setStatus(v); setSelected(new Set()); }}
        items={[
          { value: '', label: 'All', count: counts.data?.all },
          { value: 'active', label: 'Active', count: counts.data?.active },
          { value: 'invited', label: 'Invited', count: counts.data?.invited },
          { value: 'suspended', label: 'Suspended', count: counts.data?.suspended },
        ]}
      />
      <div className="row wrap" style={{ marginBottom: 12 }}>
        <SearchInput label="Search users" placeholder="Name, email or roll number" value={search} onChange={(e) => setSearch(e.target.value)} style={{ width: 'min(300px, 100%)' }} />
        <FilterSelect label="Role" value={role} onChange={(e) => setRole(e.target.value)} options={[{ value: '', label: 'All roles' }, ...ROLE_OPTIONS]} />
        <FilterSelect label="Department" value={dept} onChange={(e) => setDept(e.target.value)} options={[{ value: '', label: 'All departments' }, ...(q.data?.departments ?? []).map((d) => ({ value: d, label: d }))]} />
      </div>
      <Card clip>
        {selected.size > 0 && (
          <div className="row wrap" style={{ padding: '8px 14px', background: 'var(--c-brand-50)', borderBottom: '1px solid var(--c-brand-200)' }}>
            <strong className="small">{selected.size} selected</strong>
            <Button size="sm" onClick={() => setStatusTarget({ ids: [...selected], status: 'active' })}>Reactivate</Button>
            <Button size="sm" variant="danger" onClick={() => setStatusTarget({ ids: [...selected], status: 'suspended' })}>Suspend</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
          </div>
        )}
        <QueryState query={q} rows={8}>
          {(d) =>
            d.docs.length === 0 ? (
              <EmptyState icon="users" title="No users match" description="Try another search or filter." />
            ) : (
              <>
                {isMobile ? (
                  d.docs.map((u) => (
                    <ListItem key={u._id} leading={<Avatar name={u.fullName} src={u.avatar} size={36} />} title={u.fullName} subtitle={`${ROLE_LABEL[u.role]} · ${u.department ?? '—'}`} trailing={rowMenu(u)}>
                      <div style={{ marginTop: 6 }}><Badge tone={STATUS_TONE[u.status]}>{STATUS_LABEL[u.status]}</Badge></div>
                    </ListItem>
                  ))
                ) : (
                  <DataTable
                    caption="Users"
                    rows={d.docs}
                    isSelected={(u) => selected.has(u._id)}
                    columns={[
                      { key: 'sel', width: 40, header: <Checkbox label={<span className="sr-only">Select all on this page</span>} checked={allSelected} onChange={toggleAll} />, render: (u) => (u._id === me._id ? null : <Checkbox label={<span className="sr-only">Select {u.fullName}</span>} checked={selected.has(u._id)} onChange={() => toggle(u._id)} />) },
                      { key: 'user', header: 'User', render: (u) => (<span className="row"><Avatar name={u.fullName} src={u.avatar} size={30} /><span style={{ minWidth: 0 }}><span className="strong" style={{ display: 'block' }}>{u.fullName}{u._id === me._id && <span className="muted"> (you)</span>}</span><span className="small muted truncate" style={{ display: 'block' }}>{u.email}</span></span></span>) },
                      { key: 'role', header: 'Role', render: (u) => ROLE_LABEL[u.role] },
                      { key: 'dept', header: 'Department', render: (u) => u.department ?? '—' },
                      { key: 'roll', header: 'Roll no.', render: (u) => <span className="num small">{u.rollNo ?? '—'}</span> },
                      { key: 'status', header: 'Status', render: (u) => <Badge tone={STATUS_TONE[u.status]}>{STATUS_LABEL[u.status]}</Badge> },
                      { key: 'last', header: 'Last sign-in', render: (u) => <span className="small muted">{u.lastLoginAt ? formatRelative(u.lastLoginAt) : 'Never'}</span> },
                      { key: 'menu', header: <span className="sr-only">Actions</span>, align: 'right', render: rowMenu },
                    ]}
                  />
                )}
                <Pagination page={d.page} totalPages={d.totalPages} totalDocs={d.totalDocs} limit={d.limit} onChange={(p) => setPage(String(p))} />
              </>
            )
          }
        </QueryState>
      </Card>
      <InviteDialog open={inviteOpen} onClose={() => setInviteOpen(false)} />
      {editing && <EditUserDialog user={editing} onClose={() => setEditing(null)} />}
      <StatusDialog key={statusTarget ? statusTarget.ids.join(",") + statusTarget.status : "closed"} target={statusTarget} onClose={() => setStatusTarget(null)} onDone={() => { setStatusTarget(null); setSelected(new Set()); }} />
    </>
  );
}
