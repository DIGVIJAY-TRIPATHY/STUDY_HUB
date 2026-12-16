import { ACADEMIC } from '@/config/constants';

/** Consecutive classes a student must attend to reach the minimum percentage. */
export function classesNeeded(attended, held, minPercent = ACADEMIC.attendanceMinPercent) {
  const p = minPercent / 100;
  if (held <= 0 || attended / held >= p) return 0;
  return Math.ceil((p * held - attended) / (1 - p));
}

export function attendanceTone(percent, minPercent = ACADEMIC.attendanceMinPercent) {
  if (percent === null || percent === undefined) return 'muted';
  if (percent < minPercent) return 'danger';
  if (percent < minPercent + 5) return 'warning';
  return 'success';
}

/** Badge descriptor for a student's assessment status. */
export function assessmentStatusBadge(item) {
  switch (item.myStatus) {
    case 'graded':
      return { tone: 'success', label: `Graded ${formatScore(item.myScore)}/${item.maxMarks}` };
    case 'submitted':
      return { tone: 'neutral', label: item.isLate ? 'Submitted late' : 'Awaiting grade' };
    case 'draft':
      return { tone: 'brand', label: 'Draft saved' };
    case 'missing':
      return { tone: 'danger', label: 'Missing' };
    case 'late_open':
      return { tone: 'warning', label: 'Late — still open' };
    case 'scheduled':
      return { tone: 'info', label: 'Scheduled' };
    default:
      return { tone: 'warning', label: 'Not started' };
  }
}

const formatScore = (n) => (Number.isInteger(n) ? n : Number(n).toFixed(1));
