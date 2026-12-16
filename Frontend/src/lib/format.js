import { ACADEMIC } from '@/config/constants';

const TZ = ACADEMIC.timezone;

const dtf = (opts) => new Intl.DateTimeFormat('en-IN', { timeZone: TZ, ...opts });
const F = {
  deadline: dtf({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  short: dtf({ weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  date: dtf({ day: 'numeric', month: 'short', year: 'numeric' }),
  dayMonth: dtf({ day: 'numeric', month: 'short' }),
  weekday: dtf({ weekday: 'short', day: 'numeric', month: 'short' }),
  time: dtf({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  long: dtf({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
};

const valid = (d) => d instanceof Date && !Number.isNaN(d.getTime());
const toDate = (v) => (v instanceof Date ? v : new Date(v));

function safe(fmt, value) {
  if (value === null || value === undefined || value === '') return '—';
  const d = toDate(value);
  return valid(d) ? fmt.format(d) : '—';
}

/** "Sun, 22 Nov 2026, 23:59 IST" — deadlines always carry year and timezone. */
export const formatDeadline = (v) => (safe(F.deadline, v) === '—' ? '—' : `${safe(F.deadline, v)} IST`);
export const formatDateTime = (v) => safe(F.short, v);
export const formatDate = (v) => safe(F.date, v);
export const formatDayMonth = (v) => safe(F.dayMonth, v);
export const formatWeekday = (v) => safe(F.weekday, v);
export const formatTime = (v) => safe(F.time, v);
export const formatLongDate = (v) => safe(F.long, v);

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const UNITS = [
  ['year', 365 * 864e5],
  ['month', 30 * 864e5],
  ['week', 7 * 864e5],
  ['day', 864e5],
  ['hour', 36e5],
  ['minute', 6e4],
];

/** "in 5 days", "2 hours ago", "just now" */
export function formatRelative(value, now = Date.now()) {
  if (!value) return '';
  const d = toDate(value);
  if (!valid(d)) return '';
  const diff = d.getTime() - now;
  const abs = Math.abs(diff);
  for (const [unit, ms] of UNITS) {
    if (abs >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return 'just now';
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('en-IN');

export const formatINR = (n) => (Number.isFinite(n) ? inr.format(n) : '—');
export const formatNumber = (n) => (Number.isFinite(n) ? num.format(n) : '—');
export const formatPercent = (n, digits = 0) => (Number.isFinite(n) ? `${n.toFixed(digits)}%` : '—');

export function formatMarks(got, max) {
  if (got === null || got === undefined) return '—';
  const g = Number.isInteger(got) ? got : got.toFixed(1);
  return max === undefined ? String(g) : `${g} / ${max}`;
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/** "Good morning" in the institution's timezone. */
export function greeting(now = new Date()) {
  const h = Number(dtf({ hour: 'numeric', hourCycle: 'h23' }).format(now));
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export const pluralize = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
