import { route } from '../router';
import { addDays, created, fail, includesCI, mondayOf, nowIso, oid, ok, paginate, requireAuth, requireRole, validate, isNonEmpty, istDateStr } from '../core';
import { save } from '../db';
import {
  attendanceStats, audit, classesNeeded, courseOf, courseRef, instructorSections, internalMarks, minAttendance, sectionById,
  sectionForCourse, sessionsOn, stripPrivate, studentAssessments, studentSections, assessmentSummary, userRef,
} from './_lib';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function nextSession(section) {
  const today = istDateStr();
  const nowHm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  for (let i = 0; i < 8; i += 1) {
    const d = addDays(today, i);
    const [y, m, dd] = d.split('-').map(Number);
    const wd = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
    const slot = section.schedule
      .filter((s) => s.day === wd && (i > 0 || s.start > nowHm))
      .sort((a, b) => a.start.localeCompare(b.start))[0];
    if (slot) return { date: d, dayLabel: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAY[wd], ...slot };
  }
  return null;
}

/* ───────────── courses ───────────── */

route('GET', '/courses', (ctx) => {
  const user = requireAuth(ctx);
  const { db } = ctx;
  const sections = user.role === 'student' ? studentSections(db, user._id) : user.role === 'instructor' ? instructorSections(db, user._id) : fail(403, 'Use GET /sections');
  const min = minAttendance(db);
  return ok(
    sections.map((s) => {
      const c = courseOf(db, s.course);
      const lessons = c.modules.flatMap((m) => m.lessons);
      const p = db.progress.find((x) => x.user === user._id && x.course === c._id);
      const att = user.role === 'student' ? attendanceStats(db, s._id, user._id) : null;
      return {
        ...courseRef(c),
        department: c.department,
        section: { _id: s._id, name: s.name },
        instructors: s.instructors.map((id) => userRef(db, id)),
        progress: { completed: p?.completedLessons.length ?? 0, total: lessons.length },
        attendance: att ? { ...att, belowMinimum: att.percent !== null && att.percent < min } : null,
        nextSession: nextSession(s),
        studentCount: s.students.length,
      };
    }),
  );
});

route('GET', '/courses/:courseId', (ctx) => {
  const user = requireAuth(ctx);
  const { db, params } = ctx;
  const course = courseOf(db, params.courseId);
  if (!course) fail(404, 'Course not found');
  const section = sectionForCourse(db, course._id, user);
  if (!section) fail(403, 'You are not enrolled in this course');
  const p = db.progress.find((x) => x.user === user._id && x.course === course._id);
  const done = new Set(p?.completedLessons ?? []);
  const modules = course.modules.map((m) => ({
    _id: m._id,
    title: m.title,
    order: m.order,
    unlockAt: m.unlockAt,
    locked: Boolean(m.unlockAt && new Date(m.unlockAt) > new Date()),
    lessons: m.lessons.map((l) => ({ ...l, completed: done.has(l._id) })),
  }));
  const allLessons = modules.flatMap((m) => (m.locked ? [] : m.lessons.map((l) => ({ ...l, moduleTitle: m.title }))));
  const resume = allLessons.find((l) => !l.completed) ?? null;
  const instructorDocs = section.instructors.map((id) => db.users.find((u) => u._id === id)).filter(Boolean);

  let standing = null;
  if (user.role === 'student') {
    const att = attendanceStats(db, section._id, user._id);
    const im = internalMarks(db, section, user._id);
    const list = studentAssessments(db, user._id).filter((a) => a.course === course._id).map((a) => assessmentSummary(db, a, user._id));
    const nextDue = list.filter((a) => ['todo', 'draft', 'late_open'].includes(a.myStatus)).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))[0] ?? null;
    standing = {
      internal: im.internal,
      internalSoFarMax: im.internalSoFarMax,
      internalMax: im.internalMax,
      attendance: { ...att, minPercent: minAttendance(db), needed: classesNeeded(att.attended, att.held, minAttendance(db)) },
      submitted: list.filter((a) => ['submitted', 'graded'].includes(a.myStatus)).length,
      totalAssessments: list.filter((a) => a.myStatus !== 'scheduled').length,
      nextDue,
      assessments: list,
    };
  }

  return ok({
    ...courseRef(course),
    department: course.department,
    description: course.description,
    section: { _id: section._id, name: section.name, schedule: section.schedule },
    instructors: instructorDocs.map((u) => ({ _id: u._id, fullName: u.fullName, email: u.email, officeHours: u.officeHours ?? null, avatar: u.avatar })),
    modules,
    progress: { completed: done.size, total: course.modules.flatMap((m) => m.lessons).length },
    resume,
    standing,
  });
});

route('PATCH', '/courses/:courseId/lessons/:lessonId/progress', (ctx) => {
  const user = requireRole(ctx, 'student');
  const { db, params, body } = ctx;
  const course = courseOf(db, params.courseId);
  if (!course || !sectionForCourse(db, course._id, user)) fail(404, 'Course not found');
  const lesson = course.modules.flatMap((m) => m.lessons).find((l) => l._id === params.lessonId);
  if (!lesson) fail(404, 'Lesson not found');
  if (typeof body.completed !== 'boolean') fail(400, 'Validation failed', [{ field: 'completed', message: 'Must be true or false' }]);
  let p = db.progress.find((x) => x.user === user._id && x.course === course._id);
  if (!p) {
    p = { _id: oid(), user: user._id, course: course._id, completedLessons: [], lastLesson: null, updatedAt: nowIso() };
    db.progress.push(p);
  }
  p.completedLessons = body.completed ? [...new Set([...p.completedLessons, lesson._id])] : p.completedLessons.filter((x) => x !== lesson._id);
  p.lastLesson = lesson._id;
  p.updatedAt = nowIso();
  save();
  return ok({ lessonId: lesson._id, completed: body.completed }, 'Progress updated');
});

route('POST', '/courses', (ctx) => {
  const admin = requireRole(ctx, 'admin');
  const { db, body } = ctx;
  validate(body, {
    code: (v) => (typeof v === 'string' && /^[A-Z]{2,4}\d{3}$/.test(v.trim().toUpperCase()) ? null : 'Use a code like CS305'),
    title: isNonEmpty('Title', 120),
    credits: (v) => (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 6 ? null : 'Credits must be 1–6'),
    department: isNonEmpty('Department', 60),
    capacity: (v) => (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 500 ? null : 'Capacity must be 1–500'),
  });
  const code = body.code.trim().toUpperCase();
  if (db.courses.some((c) => c.code === code)) fail(409, `${code} already exists`, [{ field: 'code', message: 'This code is already in use' }]);
  const course = { _id: oid(), code, title: body.title.trim(), credits: Number(body.credits), department: body.department.trim(), description: '', status: 'draft', modules: [], createdAt: nowIso() };
  db.courses.push(course);
  const section = { _id: oid(), course: course._id, term: db.term._id, name: 'A', instructors: [], students: [], capacity: Number(body.capacity), schedule: [], catalogueOnly: true };
  db.sections.push(section);
  audit(db, admin, 'course.create', `Created course ${code} ${course.title} (draft)`);
  save();
  return created({ course: courseRef(course), sectionId: section._id }, 'Course created');
});

/* ───────────── timetable ───────────── */

route('GET', '/timetable', (ctx) => {
  const user = requireAuth(ctx);
  const { db, query } = ctx;
  const ws = /^\d{4}-\d{2}-\d{2}$/.test(query.weekStart ?? '') ? mondayOf(query.weekStart) : mondayOf(istDateStr());
  const sections = user.role === 'student' ? studentSections(db, user._id) : user.role === 'instructor' ? instructorSections(db, user._id) : [];
  const days = [];
  for (let i = 0; i < 6; i += 1) {
    const date = addDays(ws, i);
    days.push({
      date,
      sessions: sessionsOn(db, sections, date).map((s) => {
        let myAttendance = null;
        if (user.role === 'student' && s._taken) myAttendance = s._taken.absent.includes(user._id) ? 'absent' : 'present';
        return { ...stripPrivate(s), myAttendance };
      }),
    });
  }
  return ok({ weekStart: ws, days });
});

/* ───────────── attendance ───────────── */

route('GET', '/attendance/me', (ctx) => {
  const user = requireRole(ctx, 'student');
  const { db } = ctx;
  const min = minAttendance(db);
  let attended = 0;
  let held = 0;
  const courses = studentSections(db, user._id).map((s) => {
    const st = attendanceStats(db, s._id, user._id);
    attended += st.attended;
    held += st.held;
    return { ...courseRef(courseOf(db, s.course)), sectionId: s._id, ...st, needed: classesNeeded(st.attended, st.held, min) };
  });
  return ok({ minPercent: min, overall: { attended, held, percent: held ? Math.round((attended / held) * 1000) / 10 : null }, courses });
});

function assertTeaches(db, user, sectionId) {
  const section = sectionById(db, sectionId);
  if (!section) fail(404, 'Section not found');
  if (user.role !== 'admin' && !section.instructors.includes(user._id)) fail(403, 'You don’t teach this section');
  return section;
}

route('GET', '/attendance/sections/:sectionId/roll', (ctx) => {
  const user = requireRole(ctx, 'instructor', 'admin');
  const { db, params, query } = ctx;
  const section = assertTeaches(db, user, params.sectionId);
  validate(query, {
    date: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? null : 'date must be YYYY-MM-DD'),
    start: (v) => (/^\d{2}:\d{2}$/.test(v ?? '') ? null : 'start must be HH:mm'),
  });
  if (query.date > istDateStr()) fail(400, 'You can’t take attendance for a future date');
  const existing = db.attendance.find((a) => a.section === section._id && a.date === query.date && a.start === query.start);
  const students = section.students
    .map((sid) => db.users.find((u) => u._id === sid))
    .filter(Boolean)
    .sort((a, b) => (a.rollNo ?? '').localeCompare(b.rollNo ?? ''))
    .map((u) => ({
      _id: u._id,
      fullName: u.fullName,
      rollNo: u.rollNo,
      avatar: u.avatar,
      status: existing ? (existing.absent.includes(u._id) ? (existing.excused?.includes(u._id) ? 'excused' : 'absent') : 'present') : 'present',
    }));
  const course = courseOf(db, section.course);
  return ok({
    section: { _id: section._id, name: section.name },
    course: courseRef(course),
    date: query.date,
    start: query.start,
    alreadyTaken: Boolean(existing),
    takenAt: existing?.takenAt ?? null,
    students,
  });
});

route('POST', '/attendance/sections/:sectionId/sessions', (ctx) => {
  const user = requireRole(ctx, 'instructor', 'admin');
  const { db, params, body } = ctx;
  const section = assertTeaches(db, user, params.sectionId);
  validate(body, {
    date: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? null : 'date must be YYYY-MM-DD'),
    start: (v) => (/^\d{2}:\d{2}$/.test(v ?? '') ? null : 'start must be HH:mm'),
    records: (v) => (Array.isArray(v) && v.length ? null : 'records are required'),
  });
  if (body.date > istDateStr()) fail(400, 'You can’t take attendance for a future date');
  const valid = new Set(['present', 'absent', 'excused']);
  const enrolled = new Set(section.students);
  for (const r of body.records) {
    if (!enrolled.has(r.student)) fail(400, 'A record refers to a student not in this section');
    if (!valid.has(r.status)) fail(400, `Invalid status "${r.status}"`);
  }
  const slot = section.schedule.find((s) => s.start === body.start);
  let doc = db.attendance.find((a) => a.section === section._id && a.date === body.date && a.start === body.start);
  const absent = body.records.filter((r) => r.status !== 'present').map((r) => r.student);
  const excused = body.records.filter((r) => r.status === 'excused').map((r) => r.student);
  const updating = Boolean(doc);
  if (!doc) {
    doc = { _id: oid(), section: section._id, date: body.date, start: body.start, end: slot?.end ?? body.start };
    db.attendance.push(doc);
  }
  Object.assign(doc, { absent, excused, takenBy: user._id, takenAt: nowIso() });
  const course = courseOf(db, section.course);
  audit(db, user, 'attendance.mark', `${updating ? 'Updated' : 'Marked'} attendance for ${course.code} · ${section.name} (${body.date} ${body.start}) — ${section.students.length - absent.length}/${section.students.length} present`);
  save();
  return (updating ? ok : created)({ _id: doc._id, present: section.students.length - absent.length, absent: absent.length }, updating ? 'Attendance updated' : 'Attendance saved');
});

/* ───────────── sections ───────────── */

route('GET', '/sections/mine', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db } = ctx;
  return ok(
    instructorSections(db, user._id).map((s) => ({
      _id: s._id,
      name: s.name,
      course: courseRef(courseOf(db, s.course)),
      studentCount: s.students.length,
      schedule: s.schedule,
    })),
  );
});

function sectionStatus(s, course) {
  if (course.status === 'draft') return 'draft';
  if (s.instructors.length === 0) return 'no_instructor';
  if (s.students.length > s.capacity) return 'over_capacity';
  return 'ok';
}

route('GET', '/sections', (ctx) => {
  requireRole(ctx, 'admin');
  const { db, query } = ctx;
  let rows = db.sections.map((s) => {
    const c = courseOf(db, s.course);
    return {
      _id: s._id,
      name: s.name,
      course: { ...courseRef(c), department: c.department, status: c.status },
      instructors: s.instructors.map((id) => userRef(db, id)),
      enrolled: s.students.length,
      capacity: s.capacity,
      status: sectionStatus(s, c),
    };
  });
  // Draft courses without sections still appear in the catalogue.
  db.courses
    .filter((c) => !db.sections.some((s) => s.course === c._id))
    .forEach((c) => rows.push({ _id: `course-${c._id}`, name: '—', course: { ...courseRef(c), department: c.department, status: c.status }, instructors: [], enrolled: 0, capacity: 0, status: c.status === 'draft' ? 'draft' : 'no_instructor', courseOnly: true }));
  if (query.search) rows = rows.filter((r) => includesCI(r.course.code, query.search) || includesCI(r.course.title, query.search));
  if (query.department) rows = rows.filter((r) => r.course.department === query.department);
  if (query.status === 'attention') rows = rows.filter((r) => r.status !== 'ok');
  else if (query.status) rows = rows.filter((r) => r.status === query.status);
  rows.sort((a, b) => a.course.code.localeCompare(b.course.code) || a.name.localeCompare(b.name));
  const departments = [...new Set(db.courses.map((c) => c.department))].sort();
  return ok({ ...paginate(rows, query), departments, attentionCount: db.sections.filter((s) => sectionStatus(s, courseOf(db, s.course)) !== 'ok').length });
});

route('PATCH', '/sections/:id', (ctx) => {
  const admin = requireRole(ctx, 'admin');
  const { db, params, body } = ctx;
  const s = sectionById(db, params.id);
  if (!s) fail(404, 'Section not found');
  const course = courseOf(db, s.course);
  const changes = [];
  if (body.instructorIds !== undefined) {
    if (!Array.isArray(body.instructorIds)) fail(400, 'instructorIds must be an array');
    const bad = body.instructorIds.find((id) => db.users.find((u) => u._id === id)?.role !== 'instructor');
    if (bad) fail(400, 'Validation failed', [{ field: 'instructorIds', message: 'Only instructors can be assigned' }]);
    s.instructors = [...new Set(body.instructorIds)];
    changes.push(`instructors → ${s.instructors.map((id) => userRef(db, id)?.fullName).join(', ') || 'none'}`);
  }
  if (body.capacity !== undefined) {
    const cap = Number(body.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 500) fail(400, 'Validation failed', [{ field: 'capacity', message: 'Capacity must be 1–500' }]);
    s.capacity = cap;
    changes.push(`capacity → ${cap}`);
  }
  if (body.publishCourse === true && course.status === 'draft') {
    course.status = 'published';
    changes.push('course published');
  }
  if (!changes.length) fail(400, 'Nothing to update');
  audit(db, admin, 'section.update', `${course.code} · ${s.name}: ${changes.join('; ')}`);
  save();
  return ok({ _id: s._id, status: sectionStatus(s, course) }, 'Section updated');
});
