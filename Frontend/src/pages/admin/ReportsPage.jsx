import { Card, CardBody, CardHeader, DataTable, FilterSelect, QueryState, StatTile, Button, EmptyState } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { LineChart } from '@/components/charts/LineChart';
import { BarChart } from '@/components/charts/BarChart';
import { useReports } from '@/queries';
import { useUrlState } from '@/hooks/useUrlState';
import { downloadCsv } from '@/lib/download';
import { formatDateTime, formatNumber, formatPercent } from '@/lib/format';

export default function ReportsPage() {
  const [dept, setDept] = useUrlState('department', '');
  const q = useReports({ department: dept || undefined });

  const exportCsv = () =>
    downloadCsv(
      'department_report.csv',
      [
        { header: 'Department', value: (r) => r.department },
        { header: 'Students', value: (r) => r.students },
        { header: 'Sections', value: (r) => r.sections },
        { header: 'Attendance %', value: (r) => r.attendancePercent ?? '' },
        { header: 'Avg internal %', value: (r) => r.avgInternalPercent ?? '' },
        { header: 'Below minimum attendance', value: (r) => r.lowAttendance },
      ],
      q.data.departments,
    );

  return (
    <>
      <PageHeader
        title="Reports & analytics"
        breadcrumbs={[{ label: 'Administration' }, { label: 'Reports' }]}
        description={q.data ? `Generated ${formatDateTime(q.data.generatedAt)} · current term` : undefined}
        actions={
          <>
            <FilterSelect label="Department" value={dept} onChange={(e) => setDept(e.target.value)} options={[{ value: '', label: 'All departments' }, ...(q.data?.filters.departments ?? []).map((d) => ({ value: d, label: d }))]} />
            <Button icon="download" onClick={exportCsv} disabled={!q.data}>Export CSV</Button>
          </>
        }
      />
      <QueryState query={q} rows={6}>
        {(d) => (
          <div className="stack">
            <div className="grid-4">
              <StatTile label="Average attendance" value={formatPercent(d.kpis.averageAttendance, 1)} />
              <StatTile label={`Below ${d.kpis.minAttendancePercent}% attendance`} value={formatNumber(d.kpis.lowAttendanceStudents)} hint="Students at risk of detention" trend={d.kpis.lowAttendanceStudents ? 'down' : undefined} />
              <StatTile label="On-time submissions" value={formatPercent(d.kpis.onTimeSubmissionRate, 1)} />
              <StatTile label="Avg. feedback turnaround" value={d.kpis.avgFeedbackTurnaroundDays ?? '—'} suffix="days" hint="Target ≤ 7 days" />
            </div>
            <div className="grid-2">
              <Card>
                <CardHeader title="Weekly attendance" subtitle={dept ? `${dept} vs institution` : 'Institution'} />
                <CardBody>
                  <LineChart
                    title="Weekly attendance percentage"
                    data={d.attendanceTrend}
                    threshold={d.kpis.minAttendancePercent}
                    series={dept ? [{ key: 'percent', label: dept, color: '#3349D6' }, { key: 'institution', label: 'Institution', color: '#0E7A6E' }] : [{ key: 'institution', label: 'Institution', color: '#3349D6' }]}
                  />
                </CardBody>
              </Card>
              <Card>
                <CardHeader title="Internal marks distribution" subtitle="Released grades only · % of students per band" />
                <CardBody>
                  {d.gradeDistribution.every((g) => g.count === 0) ? (
                    <EmptyState icon="chart" title="No released grades yet" />
                  ) : (
                    <BarChart title="Grade distribution" data={d.gradeDistribution.map((g) => ({ label: g.grade, value: g.percent, highlight: g.grade === 'F' }))} />
                  )}
                </CardBody>
              </Card>
            </div>
            <Card clip>
              <CardHeader title="By department" />
              <DataTable
                caption="Department summary"
                rowKey="department"
                rows={d.departments}
                columns={[
                  { key: 'department', header: 'Department', render: (r) => <span className="strong">{r.department}</span> },
                  { key: 'students', header: 'Students', align: 'right', render: (r) => <span className="num">{formatNumber(r.students)}</span> },
                  { key: 'sections', header: 'Sections', align: 'right', render: (r) => <span className="num">{r.sections}</span> },
                  { key: 'att', header: 'Attendance', align: 'right', render: (r) => <span className="num">{formatPercent(r.attendancePercent, 1)}</span> },
                  { key: 'int', header: 'Avg internal', align: 'right', render: (r) => <span className="num">{formatPercent(r.avgInternalPercent)}</span> },
                  { key: 'low', header: `Below ${d.kpis.minAttendancePercent}%`, align: 'right', render: (r) => <span className={r.lowAttendance ? 'num danger-text strong' : 'num'}>{r.lowAttendance}</span> },
                ]}
              />
            </Card>
          </div>
        )}
      </QueryState>
    </>
  );
}
