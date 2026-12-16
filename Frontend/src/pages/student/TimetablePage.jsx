import { useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  Badge, Banner, Card, CardBody, CardHeader, CourseCode, EmptyState, IconButton, Button, ProgressBar, QueryState, SkeletonRows,
} from '@/components/ui';
import { ListItem } from '@/components/common/ListItem';
import { PageHeader } from '@/components/layout/PageHeader';
import { useMyAttendance, useTimetable } from '@/queries';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { formatDayMonth, formatPercent, formatWeekday } from '@/lib/format';
import { attendanceTone } from '@/lib/academic';
import styles from './TimetablePage.module.css';

const HOUR_START = 8;
const HOUR_END = 18;
const ROW = 56;
const COLORS = ['#3349D6', '#0E7A6E', '#D98A0B', '#B42361', '#6D3FD1'];
const BG = ['#EEF1FF', '#E5F5F2', '#FFF4E0', '#FCEBF2', '#F1ECFF'];

const istToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function mondayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(dateStr, wd === 0 ? -6 : 1 - wd);
}
const minutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const nowMinutesIst = () => minutes(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()));
const colorIndex = (code) => [...code].reduce((h, ch) => (h * 17 + ch.charCodeAt(0)) >>> 0, 0) % 5;

function WeekGrid({ week }) {
  const today = istToday();
  const hours = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);
  const nowMin = nowMinutesIst();
  const showNow = week.days.some((d) => d.date === today) && nowMin >= HOUR_START * 60 && nowMin <= HOUR_END * 60;
  return (
    <Card clip>
      <div className={styles.grid}>
        <div className={styles.dayHead} />
        {week.days.map((d) => (
          <div key={d.date} className={clsx(styles.dayHead, d.date === today && styles.today)}>
            {formatWeekday(d.date)}
          </div>
        ))}
      </div>
      <div className={styles.grid} style={{ gridAutoRows: ROW }}>
        {hours.map((h) => (
          <div key={h} style={{ display: 'contents' }}>
            <div className={styles.timeCol}>{`${String(h).padStart(2, '0')}:00`}</div>
            {week.days.map((d) => (
              <div key={d.date} className={clsx(styles.cell, d.date === today && styles.cellToday)} />
            ))}
          </div>
        ))}
        {week.days.map((d, col) =>
          d.sessions.map((s) => {
            const top = ((minutes(s.start) - HOUR_START * 60) / 60) * ROW + 3;
            const height = ((minutes(s.end) - minutes(s.start)) / 60) * ROW - 6;
            const ci = colorIndex(s.course.code);
            return (
              <div
                key={`${d.date}-${s.sectionId}-${s.start}`}
                className={styles.event}
                style={{ top, height, left: `calc(56px + ${col} * (100% - 56px) / 6 + 3px)`, width: 'calc((100% - 56px) / 6 - 6px)', background: BG[ci], borderColor: COLORS[ci] }}
                title={`${s.course.code} ${s.course.title} · ${s.type} · ${s.room} · ${s.start}–${s.end}`}
              >
                <strong style={{ color: 'var(--c-ink)' }}>{s.course.code}</strong> <span className="muted">{s.type}</span>
                <div className="muted">{s.room}</div>
                {s.myAttendance === 'absent' && <div className="danger-text strong">Absent</div>}
              </div>
            );
          }),
        )}
        {showNow && <div className={styles.nowLine} style={{ top: ((nowMin - HOUR_START * 60) / 60) * ROW }} aria-hidden="true" />}
      </div>
    </Card>
  );
}

function DayAgenda({ week, selected, onSelect }) {
  const day = week.days.find((d) => d.date === selected) ?? week.days[0];
  return (
    <div className="stack-sm">
      <div className={styles.dayPick} role="group" aria-label="Day">
        {week.days.map((d) => (
          <button key={d.date} type="button" className={styles.dayBtn} aria-pressed={d.date === day.date} onClick={() => onSelect(d.date)}>
            {formatWeekday(d.date).split(',')[0]}
            <strong>{Number(d.date.slice(8))}</strong>
          </button>
        ))}
      </div>
      <Card clip>
        {day.sessions.length === 0 ? (
          <EmptyState icon="calendar" title="No classes" description={`Nothing scheduled on ${formatWeekday(day.date)}.`} />
        ) : (
          day.sessions.map((s) => (
            <ListItem
              key={`${s.sectionId}-${s.start}`}
              leading={<span className="small num muted" style={{ width: 44 }}>{s.start}</span>}
              title={`${s.course.code} ${s.course.title}`}
              subtitle={`${s.type} · ${s.room} · until ${s.end}`}
              trailing={s.myAttendance === 'present' ? <Badge tone="success">Present</Badge> : s.myAttendance === 'absent' ? <Badge tone="danger">Absent</Badge> : null}
            />
          ))
        )}
      </Card>
    </div>
  );
}

function AttendancePanel() {
  const q = useMyAttendance();
  return (
    <Card>
      <CardHeader title="Attendance" subtitle={q.data ? `Minimum ${q.data.minPercent}% to sit end-semester exams` : undefined} />
      <QueryState query={q} rows={5}>
        {(d) => (
          <>
            {d.courses.map((c) => {
              const below = c.percent !== null && c.percent < d.minPercent;
              return (
                <div key={c._id} style={{ padding: '12px 20px', borderBottom: '1px solid var(--c-line-2)' }}>
                  <div className="row-between">
                    <span className="row" style={{ gap: 8 }}>
                      <CourseCode code={c.code} />
                      <span className="small truncate">{c.title}</span>
                    </span>
                    <strong className={clsx('num', below && 'danger-text')}>{formatPercent(c.percent)}</strong>
                  </div>
                  <div style={{ margin: '8px 0 4px' }}>
                    <ProgressBar value={c.percent ?? 0} tone={attendanceTone(c.percent, d.minPercent)} threshold={d.minPercent} label={`${c.code} attendance`} />
                  </div>
                  <div className="small muted">
                    {c.attended} of {c.held} classes{c.needed > 0 && <span className="danger-text"> · attend the next {c.needed} to reach {d.minPercent}%</span>}
                  </div>
                </div>
              );
            })}
            <CardBody>
              <div className="row-between">
                <strong>Overall</strong>
                <strong className="num">{formatPercent(d.overall.percent)}</strong>
              </div>
              <p className="small muted" style={{ marginTop: 8 }}>
                Missed a class for a medical or official reason? Submit a condonation request to your department office with supporting documents.
              </p>
            </CardBody>
          </>
        )}
      </QueryState>
    </Card>
  );
}

export default function TimetablePage() {
  const isMobile = useIsMobile();
  const [weekStart, setWeekStart] = useState(() => mondayOf(istToday()));
  const [selected, setSelected] = useState(istToday);
  const q = useTimetable(weekStart);
  const isThisWeek = weekStart === mondayOf(istToday());
  const range = useMemo(() => `${formatDayMonth(weekStart)} – ${formatDayMonth(addDays(weekStart, 5))}`, [weekStart]);

  const moveWeek = (n) => {
    const next = addDays(weekStart, n * 7);
    setWeekStart(next);
    setSelected(next);
  };

  return (
    <>
      <PageHeader
        title="Timetable & attendance"
        breadcrumbs={[{ label: 'Academics' }, { label: 'Timetable & attendance' }]}
        description={`${range} · times in IST`}
        actions={
          <>
            <IconButton icon="chevron-left" label="Previous week" variant="secondary" onClick={() => moveWeek(-1)} />
            <Button
              disabled={isThisWeek}
              onClick={() => {
                setWeekStart(mondayOf(istToday()));
                setSelected(istToday());
              }}
            >
              This week
            </Button>
            <IconButton icon="chevron-right" label="Next week" variant="secondary" onClick={() => moveWeek(1)} />
          </>
        }
      />
      <div className="layout-aside">
        <div style={{ minWidth: 0 }}>
          {q.isPending ? (
            <Card>
              <SkeletonRows rows={6} />
            </Card>
          ) : q.isError ? (
            <Banner tone="danger" action={<Button size="sm" onClick={() => q.refetch()}>Retry</Button>}>
              {q.error.message}
            </Banner>
          ) : isMobile ? (
            <DayAgenda week={q.data} selected={selected} onSelect={setSelected} />
          ) : (
            <WeekGrid week={q.data} />
          )}
        </div>
        <AttendancePanel />
      </div>
    </>
  );
}
