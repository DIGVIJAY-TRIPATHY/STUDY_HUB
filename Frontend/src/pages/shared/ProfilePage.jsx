import { useEffect, useState } from 'react';
import { Avatar, Badge, Button, Card, CardBody, CardHeader, Switch, TextField, useToast } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAuth } from '@/context/AuthContext';
import { useUpdateMe } from '@/queries';
import { ROLE_LABEL } from '@/config/constants';
import { formatDateTime } from '@/lib/format';

function Row({ label, value }) {
  return (
    <div className="row-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--c-line-2)', gap: 16 }}>
      <span className="muted small">{label}</span>
      <span className="strong small" style={{ textAlign: 'right' }}>{value ?? '—'}</span>
    </div>
  );
}

export default function ProfilePage() {
  const { user, signOut } = useAuth();
  const toast = useToast();
  const update = useUpdateMe();
  const [phone, setPhone] = useState(user.phone ?? '');
  const [guardianName, setGuardianName] = useState(user.guardian?.name ?? '');
  const [guardianPhone, setGuardianPhone] = useState(user.guardian?.phone ?? '');
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setPhone(user.phone ?? '');
    setGuardianName(user.guardian?.name ?? '');
    setGuardianPhone(user.guardian?.phone ?? '');
  }, [user]);

  const isStudent = user.role === 'student';
  const dirty = phone !== (user.phone ?? '') || (isStudent && (guardianName !== (user.guardian?.name ?? '') || guardianPhone !== (user.guardian?.phone ?? '')));

  const save = (e) => {
    e.preventDefault();
    const body = { phone: phone.trim() || null };
    if (isStudent) body.guardian = { name: guardianName.trim(), phone: guardianPhone.trim() };
    update.mutate(body, {
      onSuccess: () => {
        setErrors({});
        toast.success('Profile updated');
      },
      onError: (err) => {
        setErrors(err.fieldErrors ?? {});
        toast.error('Couldn’t save profile', err.message);
      },
    });
  };

  const setPref = (key, value) =>
    update.mutate(
      { notificationPrefs: { ...user.notificationPrefs, [key]: value } },
      { onSuccess: () => toast.success('Notification preferences saved'), onError: (e) => toast.error('Couldn’t save', e.message) },
    );

  return (
    <>
      <PageHeader title="Profile & settings" breadcrumbs={[{ label: 'Account' }, { label: 'Profile' }]} />
      <Card padded className="row wrap" style={{ marginBottom: 16, gap: 16 }}>
        <Avatar name={user.fullName} src={user.avatar} size={64} />
        <div className="grow">
          <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--c-ink)' }}>{user.fullName}</div>
          <div className="small muted">
            {ROLE_LABEL[user.role]}
            {user.rollNo ? ` · Roll ${user.rollNo}` : ''}
            {user.department ? ` · ${user.department}` : ''}
            {user.semester ? ` · Semester ${user.semester}` : ''}
          </div>
        </div>
        <Badge tone="success">Active</Badge>
      </Card>

      <div className="grid-2">
        <Card>
          <CardHeader title="Contact details" subtitle="You can edit these" />
          <CardBody>
            <form className="stack" onSubmit={save} noValidate>
              <TextField label="Google account" value={user.email} disabled hint="Your sign-in account. Contact your admin to change it." />
              <TextField label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} placeholder="+91 98765 43210" />
              {isStudent && (
                <>
                  <TextField label="Guardian name" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} error={errors.guardianName} />
                  <TextField label="Guardian phone" type="tel" inputMode="tel" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} error={errors.guardianPhone} />
                </>
              )}
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" disabled={!dirty} loading={update.isPending}>
                  Save changes
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        <div className="stack">
          <Card>
            <CardHeader title={isStudent ? 'Academic record' : 'Account'} subtitle="From the registrar · read-only" />
            <CardBody>
              {isStudent && (
                <>
                  <Row label="Programme" value={user.program} />
                  <Row label="Batch" value={user.batch} />
                  <Row label="Semester · section" value={`${user.semester} · ${user.section}`} />
                  <Row label="Faculty advisor" value={user.advisor} />
                </>
              )}
              <Row label="Role" value={ROLE_LABEL[user.role]} />
              <Row label="Department" value={user.department} />
              <Row label="Last sign-in" value={formatDateTime(user.lastLoginAt)} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Notifications" />
            <CardBody>
              <Switch label="Email notifications" description="Deadlines, grades and important notices" checked={Boolean(user.notificationPrefs?.email)} onChange={(v) => setPref('email', v)} disabled={update.isPending} />
              <Switch label="Push notifications" description="On this device, when supported" checked={Boolean(user.notificationPrefs?.push)} onChange={(v) => setPref('push', v)} disabled={update.isPending} />
            </CardBody>
          </Card>
          <Card padded className="row-between">
            <div>
              <div className="strong">Sign out</div>
              <div className="small muted">Ends your session on this device.</div>
            </div>
            <Button variant="danger" icon="logout" onClick={signOut}>
              Sign out
            </Button>
          </Card>
        </div>
      </div>
    </>
  );
}
