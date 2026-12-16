import { Badge, ButtonLink, Card, CardBody, CardHeader, EmptyState, QueryState, StatTile } from '@/components/ui';
import { IconTile, ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAppConfig, useDashboard } from '@/queries';
import { PATHS } from '@/config/paths';
import { formatDate, formatNumber, formatRelative } from '@/lib/format';

const ACTION_META = {
  invites: ['user-plus', 'warning'],
  no_instructor: ['book', 'danger'],
  over_capacity: ['alert', 'warning'],
  draft: ['edit', 'neutral'],
};
const EVENT_TONE = { exam: 'danger', deadline: 'warning', holiday: 'success', academic: 'info', event: 'brand' };

export default function AdminOverviewPage() {
  const q = useDashboard('admin');
  const config = useAppConfig();
  const term = config.data?.term;
  return (
    <>
      <PageHeader
        title="Overview"
        description={term ? `${term.name} · Week ${term.week} of ${term.totalWeeks}` : undefined}
        actions={<ButtonLink to={PATHS.admin.users} variant="primary" icon="user-plus">Invite users</ButtonLink>}
      />
      <QueryState query={q} rows={6}>
        {(d) => (
          <div className="stack">
            <div className="grid-4">
              <StatTile icon="user-plus" label="Pending invitations" value={d.kpis.pendingInvites} hint="Haven’t signed in yet" />
              <StatTile icon="book" label="Sections needing attention" value={d.kpis.sectionsNeedingAttention} hint="No instructor or over capacity" trend={d.kpis.sectionsNeedingAttention ? 'down' : undefined} />
              <StatTile icon="calendar" label={`Students below ${d.kpis.minAttendancePercent}%`} value={formatNumber(d.kpis.lowAttendanceStudents)} suffix={`of ${formatNumber(d.kpis.totalStudents)}`} hint="At risk of exam ineligibility" />
              <StatTile icon="check" label="Grades released" value={`${d.kpis.releasedPercent}%`} hint={`of ${d.kpis.closedAssessments} closed assessments`} />
            </div>
            <div className="grid-3">
              <Card>
                <CardHeader title="Needs action" />
                {d.actions.length === 0 ? (
                  <EmptyState title="All clear" description="Nothing needs your attention right now." />
                ) : (
                  d.actions.map((a) => {
                    const [icon, tone] = ACTION_META[a.type] ?? ['info', 'neutral'];
                    return <ListItem key={a.title} to={a.to} wrap leading={<IconTile icon={icon} tone={tone} />} title={a.title} subtitle={a.detail} />;
                  })
                )}
              </Card>
              <Card>
                <CardHeader title="Academic calendar" actions={<ButtonLink to={PATHS.admin.calendar} size="sm" variant="ghost" iconRight="chevron-right">Open</ButtonLink>} />
                <CardBody>
                  {d.calendar.map((e) => (
                    <div key={e._id} className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--c-line-2)', alignItems: 'flex-start' }}>
                      <div style={{ width: 64 }} className="small num strong">{formatDate(e.startsOn).replace(/ \d{4}$/, '')}</div>
                      <div className="grow">
                        <div className="small strong">{e.title}</div>
                        <div className="small muted">{e.description}</div>
                      </div>
                      <Badge tone={EVENT_TONE[e.type] ?? 'neutral'} dot={false}>{e.type}</Badge>
                    </div>
                  ))}
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Recent activity" actions={<ButtonLink to={PATHS.admin.audit} size="sm" variant="ghost" iconRight="chevron-right">Audit log</ButtonLink>} />
                {d.recentActivity.map((l) => (
                  <ListItem key={l._id} wrap title={<span style={{ fontWeight: 500 }}>{l.summary}</span>} subtitle={`${l.actor?.fullName ?? 'System'} · ${formatRelative(l.createdAt)}`} />
                ))}
              </Card>
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}
