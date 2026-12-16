/** Shared query helpers for demo handlers (the equivalent of service-layer aggregations). */
import { addDays, istDateStr, istToIso, mondayOf, oid, nowIso } from '../core';
import { save } from '../db';

export function publicUser(u) {
  if (!u) return null;
  const { bookmarks: _b, ...rest } = u;
  return rest;
}

export function userRef(db, id) {
  const u = db.users.find((x) => x._id === id);
  return u ? { _id: u._id, fullName: u.fullName, role: u.role, avatar: u.avatar, rollNo: u.rollNo ?? null } : null;
}

export const courseOf = (db, courseId) => db.courses.find((c) => c._id === courseId);
export const courseRef = (c) => (c ? { _id: c._id, code: c.code, title: c.title, credits: c.credits } : null);
export const sectionById = (db, id) => db.sections.find((s) => s._id === id);

/** Teaching sections only (excludes admin catalogue-only sections). */
export const studentSections = (db, uid) => db.sections.filter((s) => !s.catalogueOnly && s.students.includes(uid));
export const instructorSections = (db, uid) => db.sections.filter((s) => !s.catalogueOnly && s.instructors.includes(uid));

export function sectionForCourse(db, courseId, user) {
  const list = user.role === 'student' ? studentSections(db, user._id) : user.role === 'instructor' ? instructorSections(db, user._id) : db.sections;
  return list.find((s) => s.course === courseId) ?? null;
}

export function termWeek(db) {
  const start = new Date(`${db.term.startsOn}T00:00:00Z`).getTime();
  const today = new Date(`${istDateStr()}T00:00:00Z`).getTime();
  const week = Math.floor((today - start) / (7 * 864e5)) + 1;
  return Math.min(Math.max(week, 1), db.term.totalWeeks);
}

export function attendanceStats(db, sectionId, studentId) {
  const sessions = db.attendance.filter((a) => a.section === sectionId);
  const held = sessions.length;
  const attended = sessions.filter((a) => !a.absent.includes(studentId)).length;
  return { attended, held, percent: held ? Math.round((attended / held) * 1000) / 10 : null };
}

export const minAttendance = (db) => db.settings.academic.attendanceMinPercent;

export function classesNeeded(attended, held, min) {
  const p = min / 100;
  if (held <= 0 || attended / held >= p) return 0;
  return Math.ceil((p * held - attended) / (1 - p));
}

const DAY_MS = 864e5;
export const closesAt = (a) => new Date(new Date(a.dueAt).getTime() + a.latePolicy.maxLateDays * DAY_MS).toISOString();
export const isOpenForStudents = (a) => a.status === 'published' && new Date(a.opensAt) <= new Date();

export function teachingStatus(a) {
  if (a.status === 'draft') return 'draft';
  const now = new Date();
  if (a.status === 'scheduled' || new Date(a.opensAt) > now) return 'scheduled';
  if (now <= new Date(closesAt(a))) return 'open';
  return 'closed';
}

export const submissionOf = (db, assessmentId, studentId) =>
  db.submissions.find((s) => s.assessment === assessmentId && s.student === studentId) ?? null;

/** Student-facing status for one assessment. */
export function studentStatus(db, a, uid) {
  const sub = submissionOf(db, a._id, uid);
  const now = new Date();
  if (a.status !== 'published' || new Date(a.opensAt) > now) return { myStatus: 'scheduled', sub };
  if (sub?.status === 'submitted') {
    if (sub.grade && a.gradesReleasedAt) return { myStatus: 'graded', sub, myScore: sub.grade.total };
    return { myStatus: 'submitted', sub };
  }
  if (now <= new Date(a.dueAt)) return { myStatus: sub?.status === 'draft' ? 'draft' : 'todo', sub };
  if (now <= new Date(closesAt(a))) return { myStatus: 'late_open', sub };
  return { myStatus: 'missing', sub };
}

export function assessmentSummary(db, a, uid) {
  const { myStatus, sub, myScore } = studentStatus(db, a, uid);
  return {
    _id: a._id,
    title: a.title,
    type: a.type,
    course: courseRef(courseOf(db, a.course)),
    opensAt: a.opensAt,
    dueAt: a.dueAt,
    closesAt: closesAt(a),
    maxMarks: a.maxMarks,
    weight: a.weight,
    myStatus,
    myScore: myScore ?? null,
    isLate: sub?.isLate ?? false,
    submittedAt: sub?.submittedAt ?? null,
  };
}

export const studentAssessments = (db, uid) => {
  const secIds = new Set(studentSections(db, uid).map((s) => s._id));
  return db.assessments.filter((a) => a.status !== 'draft' && a.sections.some((s) => secIds.has(s)));
};

/** Internal marks for one student in one section (released grades only). */
export function internalMarks(db, section, uid) {
  const internalMax = db.settings.academic.internalMax;
  const items = db.assessments.filter((a) => a.sections.includes(section._id) && a.status !== 'draft');
  let earned = 0;
  let weightReleased = 0;
  const components = items.map((a) => {
    const released = Boolean(a.gradesReleasedAt);
    const sub = submissionOf(db, a._id, uid);
    let score = null;
    if (released) {
      weightReleased += a.weight;
      score = sub?.grade && sub.status === 'submitted' ? sub.grade.total : sub ? null : 0;
      if (score !== null) earned += (score / a.maxMarks) * a.weight;
    }
    return { assessmentId: a._id, title: a.title, type: a.type, maxMarks: a.maxMarks, weight: a.weight, released, score };
  });
  const totalWeight = items.reduce((n, a) => n + a.weight, 0) || 100;
  return {
    components,
    internal: weightReleased ? Math.round(((earned / totalWeight) * internalMax) * 10) / 10 : null,
    internalSoFarMax: Math.round(((weightReleased / totalWeight) * internalMax) * 10) / 10,
    internalMax,
    percentOfReleased: weightReleased ? Math.round((earned / weightReleased) * 1000) / 10 : null,
  };
}

/** Sessions occurring on a given IST date for the given sections. */
export function sessionsOn(db, sections, dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return sections
    .flatMap((s) =>
      s.schedule
        .filter((slot) => slot.day === wd)
        .map((slot) => {
          const course = courseOf(db, s.course);
          const taken = db.attendance.find((a) => a.section === s._id && a.date === dateStr && a.start === slot.start);
          return {
            sectionId: s._id,
            sectionName: s.name,
            course: courseRef(course),
            date: dateStr,
            start: slot.start,
            end: slot.end,
            startsAt: istToIso(dateStr, slot.start),
            endsAt: istToIso(dateStr, slot.end),
            room: slot.room,
            type: slot.type,
            instructor: userRef(db, s.instructors[0])?.fullName ?? null,
            studentCount: s.students.length,
            attendanceTaken: Boolean(taken),
            presentCount: taken ? s.students.length - taken.absent.length : null,
            _taken: taken ?? null,
          };
        }),
    )
    .sort((a, b) => a.start.localeCompare(b.start));
}

export const stripPrivate = (o) => {
  const { _taken: _t, ...rest } = o;
  return rest;
};

export function notify(db, userIds, title, body, link) {
  const createdAt = nowIso();
  userIds.forEach((user) => db.notifications.push({ _id: oid(), user, title, body, link, readAt: null, createdAt }));
}

export function audit(db, actor, action, summary) {
  db.audit.unshift({ _id: oid(), actor: actor._id, action, summary, ip: '127.0.0.1', createdAt: nowIso() });
  save();
}

export function noticeVisibleTo(db, n, user) {
  const aud = n.audience;
  if (user.role === 'admin') return true;
  if (n.author === user._id) return true;
  if (aud.type === 'all') return true;
  if (aud.type === 'role') return aud.role === user.role;
  if (aud.type === 'section') {
    const mine = user.role === 'student' ? studentSections(db, user._id) : instructorSections(db, user._id);
    return mine.some((s) => aud.sections.includes(s._id));
  }
  return false;
}

export function noticeAudienceIds(db, n) {
  const aud = n.audience;
  if (aud.type === 'all') return db.users.filter((u) => u.status === 'active').map((u) => u._id);
  if (aud.type === 'role') return db.users.filter((u) => u.role === aud.role && u.status === 'active').map((u) => u._id);
  const ids = new Set();
  aud.sections.forEach((sid) => sectionById(db, sid)?.students.forEach((x) => ids.add(x)));
  return [...ids];
}

export function audienceLabel(db, n) {
  const aud = n.audience;
  if (aud.type === 'all') return 'Everyone';
  if (aud.type === 'role') return aud.role === 'student' ? 'All students' : aud.role === 'instructor' ? 'All instructors' : 'Admins';
  return aud.sections
    .map((sid) => {
      const s = sectionById(db, sid);
      return s ? `${courseOf(db, s.course)?.code} · ${s.name}` : '';
    })
    .filter(Boolean)
    .join(', ');
}

export const mondayIso = (dateStr) => mondayOf(dateStr);
export { addDays, istDateStr };

/** Weekly attendance percentage across given sections for the last n weeks. */
export function weeklyAttendance(db, sectionIds, weeks = 12) {
  const set = new Set(sectionIds);
  const thisMonday = mondayOf(istDateStr());
  const out = [];
  for (let w = weeks - 1; w >= 0; w -= 1) {
    const from = addDays(thisMonday, -7 * w);
    const to = addDays(from, 7);
    let present = 0;
    let total = 0;
    db.attendance.forEach((a) => {
      if (!set.has(a.section) || a.date < from || a.date >= to) return;
      const size = sectionById(db, a.section).students.length;
      total += size;
      present += size - a.absent.length;
    });
    out.push({ weekStart: from, label: `W${termWeek(db) - w}`, percent: total ? Math.round((present / total) * 1000) / 10 : null });
  }
  return out;
}
