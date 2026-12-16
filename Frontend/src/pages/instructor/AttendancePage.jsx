import { useEffect, useMemo, useState } from 'react';
import {
  Avatar, Badge, Banner, Button, Card, CardHeader, EmptyState, FilterSelect, QueryState, SegmentedControl, Spinner, TextField, useToast,
} from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { StickyActions } from '@/components/layout/StickyActions';
import { SectionPicker } from '@/components/common/SectionPicker';
import { useMarkAttendance, useMySections, useRoll } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { formatDateTime, formatWeekday } from '@/lib/format';

const istToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const weekdayOf = (d) => {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
};
const STATUS_OPTIONS = [
  { value: 'present', label: 'P' },
  { value: 'absent', label: 'A' },
  { value: 'excused', label: 'E' },
];

function RollCall({ roll, sectionId }) {
  const toast = useToast();
  const mark = useMarkAttendance(sectionId);
  const [statuses, setStatuses] = useState(() => Object.fromEntries(roll.students.map((s) => [s._id, s.status])));
  const [filter, setFilter] = useState('');

  useEffect(() => {
    setStatuses(Object.fromEntries(roll.students.map((s) => [s._id, s.status])));
  }, [roll]);

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, excused: 0 };
    Object.values(statuses).forEach((v) => {
      c[v] += 1;
    });
    return c;
  }, [statuses]);

  const visible = roll.students.filter((s) => `${s.fullName} ${s.rollNo}`.toLowerCase().includes(filter.trim().toLowerCase()));
  const setAll = (status) => setStatuses(Object.fromEntries(roll.students.map((s) => [s._id, status])));

  const submit = () =>
    mark.mutate(
      { date: roll.date, start: roll.start, records: Object.entries(statuses).map(([student, status]) => ({ student, status })) },
      {
        onSuccess: (r) => toast.success(roll.alreadyTaken ? 'Attendance updated' : 'Attendance saved', `${r.present} present · ${r.absent} absent`),
        onError: (e) => toast.error('Couldn’t save attendance', e.message),
      },
    );

  return (
    <Card clip>
      <CardHeader
        title={`${roll.course.code} · Sec ${roll.section.name}`}
        subtitle={`${formatWeekday(roll.date)} · ${roll.start} · ${roll.students.length} students`}
        actions={roll.alreadyTaken ? <Badge tone="success">Taken {formatDateTime(roll.takenAt)}</Badge> : <Badge tone="warning">Not taken</Badge>}
      />
      <div className="row-between wrap" style={{ padding: '10px 20px', borderBottom: '1px solid var(--c-line-2)' }}>
        <TextField aria-label="Find student" placeholder="Find by name or roll number" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ maxWidth: 280 }} />
        <div className="row">
          <Button size="sm" onClick={() => setAll('present')}>All present</Button>
          <Button size="sm" onClick={() => setAll('absent')}>All absent</Button>
        </div>
      </div>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {visible.map((s) => (
          <li key={s._id} className="row" style={{ padding: '8px 20px', borderBottom: '1px solid var(--c-line-2)', minHeight: 56 }}>
            <Avatar name={s.fullName} src={s.avatar} size={34} />
            <span className="grow">
              <span className="strong truncate" style={{ display: 'block' }}>{s.fullName}</span>
              <span className="small muted">Roll {s.rollNo}</span>
            </span>
            <SegmentedControl label={`Attendance for ${s.fullName}`} value={statuses[s._id]} onChange={(v) => setStatuses((x) => ({ ...x, [s._id]: v }))} items={STATUS_OPTIONS} />
          </li>
        ))}
        {visible.length === 0 && <EmptyState icon="search" title="No students match" />}
      </ul>
      <div style={{ padding: '12px 20px' }}>
        <StickyActions>
          <span className="small muted grow" style={{ alignSelf: 'center' }}>
            {counts.present} present · {counts.absent} absent{counts.excused ? ` · ${counts.excused} excused` : ''}
          </span>
          <Button variant="primary" icon="check" onClick={submit} loading={mark.isPending}>
            {roll.alreadyTaken ? 'Update attendance' : 'Submit attendance'}
          </Button>
        </StickyActions>
      </div>
    </Card>
  );
}

export default function AttendancePage() {
  const sections = useMySections();
  const [sectionId, setSectionId] = useUrlState('section', '');
  const [date, setDate] = useUrlState('date', '');
  const [start, setStart] = useUrlState('start', '');
  const today = istToday();
  const activeSection = sections.data?.find((s) => s._id === sectionId) ?? sections.data?.[0];
  const activeDate = date || today;
  const slots = activeSection ? activeSection.schedule.filter((s) => s.day === weekdayOf(activeDate)) : [];
  const activeStart = slots.some((s) => s.start === start) ? start : (slots[0]?.start ?? '');
  const roll = useRoll(activeSection?._id, activeDate, activeStart);

  return (
    <>
      <PageHeader title="Attendance" breadcrumbs={[{ label: 'Teaching' }, { label: 'Attendance' }]} description="Mark attendance for a class session. You can correct it later; every change is logged." />
      {sections.isPending ? (
        <Spinner />
      ) : sections.isError ? (
        <Banner tone="danger">{sections.error.message}</Banner>
      ) : sections.data.length === 0 ? (
        <Card><EmptyState icon="users" title="You don’t have any classes this semester" /></Card>
      ) : (
        <div className="stack">
          <div className="row wrap">
            <SectionPicker sections={sections.data} value={activeSection._id} onChange={(v) => { setSectionId(v); setStart(''); }} />
            <TextField aria-label="Date" type="date" value={activeDate} max={today} onChange={(e) => { setDate(e.target.value); setStart(''); }} style={{ width: 170, height: 36 }} />
            {slots.length > 0 && (
              <FilterSelect label="Session" value={activeStart} onChange={(e) => setStart(e.target.value)} options={slots.map((s) => ({ value: s.start, label: `${s.start}–${s.end} · ${s.type} · ${s.room}` }))} />
            )}
          </div>
          {slots.length === 0 ? (
            <Card>
              <EmptyState icon="calendar" title="No session scheduled" description={`${activeSection.course.code} · Sec ${activeSection.name} has no class on ${formatWeekday(activeDate)}. Pick another date.`} />
            </Card>
          ) : (
            <QueryState query={roll} rows={8}>
              {(r) => <RollCall roll={r} sectionId={activeSection._id} />}
            </QueryState>
          )}
        </div>
      )}
    </>
  );
}
