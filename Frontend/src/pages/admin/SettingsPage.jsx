import { useEffect, useState } from 'react';
import { Banner, Button, Card, CardBody, CardHeader, QueryState, SelectField, Switch, TextField, useToast } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { useSettings, useUpdateSettings } from '@/queries';
import { formatDateTime } from '@/lib/format';

function SettingsForm({ settings }) {
  const toast = useToast();
  const update = useUpdateSettings();
  const [domains, setDomains] = useState(settings.auth.allowedDomains.join(', '));
  const [timeout, setTimeoutHours] = useState(String(settings.auth.sessionTimeoutHours));
  const [minAttendance, setMinAttendance] = useState(String(settings.academic.attendanceMinPercent));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    setDomains(settings.auth.allowedDomains.join(', '));
    setTimeoutHours(String(settings.auth.sessionTimeoutHours));
    setMinAttendance(String(settings.academic.attendanceMinPercent));
  }, [settings]);

  const dirty =
    domains.split(',').map((d) => d.trim()).filter(Boolean).join(',') !== settings.auth.allowedDomains.join(',') ||
    Number(timeout) !== settings.auth.sessionTimeoutHours ||
    Number(minAttendance) !== settings.academic.attendanceMinPercent;

  const save = (body, message = 'Settings saved') =>
    update.mutate(body, {
      onSuccess: () => {
        setErrors({});
        toast.success(message);
      },
      onError: (e) => {
        setErrors(e.fieldErrors ?? {});
        toast.error('Couldn’t save settings', e.message);
      },
    });

  const submit = (e) => {
    e.preventDefault();
    save({
      auth: { allowedDomains: domains.split(',').map((d) => d.trim()).filter(Boolean), sessionTimeoutHours: Number(timeout) },
      academic: { attendanceMinPercent: Number(minAttendance) },
    });
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <form onSubmit={submit} noValidate className="stack">
        <Card>
          <CardHeader title="Sign-in" subtitle="Google sign-in (Gmail). Only registered users can sign in." />
          <CardBody className="stack">
            <TextField label="Allowed email domains" value={domains} onChange={(e) => setDomains(e.target.value)} error={errors.allowedDomains} hint="Comma-separated, e.g. gmail.com. Accounts from other domains are refused." />
            <SelectField
              label="Session length"
              value={timeout}
              onChange={(e) => setTimeoutHours(e.target.value)}
              error={errors.sessionTimeoutHours}
              options={[1, 4, 8, 24, 72].map((h) => ({ value: String(h), label: h < 24 ? `${h} hour${h > 1 ? 's' : ''}` : `${h / 24} day${h > 24 ? 's' : ''}` }))}
              hint="How long a refresh token stays valid without activity."
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Academic rules" />
          <CardBody className="stack">
            <TextField label="Minimum attendance for exam eligibility (%)" type="number" min={50} max={100} value={minAttendance} onChange={(e) => setMinAttendance(e.target.value)} error={errors.attendanceMinPercent} />
          </CardBody>
        </Card>
        <div className="row-between">
          <span className="small muted">
            Last changed by {settings.updatedBy?.fullName ?? '—'} · {formatDateTime(settings.updatedAt)}
          </span>
          <Button type="submit" variant="primary" disabled={!dirty} loading={update.isPending}>
            Save changes
          </Button>
        </div>
      </form>
      <div className="stack">
        <Card>
          <CardHeader title="Modules" subtitle="Optional features outside the academic core" />
          <CardBody>
            <Switch
              label="Campus services"
              description="Fees & payments and certificate requests for students. Appears as a separate section in navigation."
              checked={settings.modules.campusServices}
              disabled={update.isPending}
              onChange={(v) => save({ modules: { campusServices: v } }, v ? 'Campus services enabled' : 'Campus services disabled')}
            />
          </CardBody>
        </Card>
        <Banner tone="info">All settings changes are recorded in the audit log.</Banner>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const q = useSettings();
  return (
    <>
      <PageHeader title="Settings" breadcrumbs={[{ label: 'Administration' }, { label: 'Settings' }]} description="Institution-wide configuration" />
      <QueryState query={q} rows={6}>
        {(s) => <SettingsForm settings={s} />}
      </QueryState>
    </>
  );
}
