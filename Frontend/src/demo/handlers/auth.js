import { route } from '../router';
import { fail, nowIso, ok, requireAuth, includesCI } from '../core';
import { resetDb, save, session } from '../db';
import { DEMO_ACCOUNT_EMAILS } from '../seed';
import {
  assessmentSummary, attendanceStats, audit, classesNeeded, courseOf, courseRef, instructorSections, internalMarks,
  istDateStr, minAttendance, noticeVisibleTo, publicUser, sessionsOn, stripPrivate, studentAssessments, studentSections,
  submissionOf, teachingStatus, termWeek, userRef, weeklyAttendance,
} from './_lib';

/* ───────────── auth ───────────── */

route('GET', '/auth/demo-accounts', ({ db }) =>
  ok(
    DEMO_ACCOUNT_EMAILS.map((email) => db.users.find((u) => u.email === email))
      .filter(Boolean)
      .map((u) => ({ fullName: u.fullName, email: u.email, role: u.role })),
  ),
);

route('POST', '/auth/google', ({ db, body }) => {
  const credential = body?.credential;
  if (!credential || typeof credential !== 'string') fail(400, 'Google credential is required', [{ field: 'credential', message: 'Required' }]);
  if (!credential.startsWith('demo:')) fail(401, 'Invalid Google credential');
  const email = credential.slice(5).trim().toLowerCase();
  const domain = email.split('@')[1];
  if (!db.settings.auth.allowedDomains.includes(domain)) fail(403, `Sign-in with @${domain} accounts is not allowed.`);
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) fail(403, `${email} isn’t registered with your institution. Ask your admin to invite you.`);
  if (user.status === 'suspended') fail(403, 'Your account is suspended. Contact your administrator.');
  if (user.status === 'invited') user.status = 'active';
  user.lastLoginAt = nowIso();
  session.set(user._id);
  audit(db, user, 'auth.login', `Signed in with Google (${user.email})`);
  save();
  return ok({ user: publicUser(user), accessToken: 'demo-access-token', refreshToken: 'demo-refresh-token' }, 'User logged in successfully');
});

route('GET', '/auth/me', (ctx) => ok(publicUser(requireAuth(ctx)), 'Current user fetched successfully'));

route('POST', '/auth/refresh-token', ({ user }) => {
  if (!user) fail(401, 'Refresh token is expired or used');
  return ok({ accessToken: 'demo-access-token', refreshToken: 'demo-refresh-token' }, 'Access token refreshed');
});

route('POST', '/auth/logout', () => {
  session.clear();
  return ok({}, 'User logged out');
});

route('POST', '/demo/reset', () => {
  resetDb();
  return ok({}, 'Demo data reset');
});

/* ───────────── app shell ───────────── */

route('GET', '/app/config', (ctx) => {
  requireAuth(ctx);
  const { db } = ctx;
  return ok({
    term: { _id: db.term._id, name: db.term.name, startsOn: db.term.startsOn, endsOn: db.term.endsOn, week: termWeek(db), totalWeeks: db.term.totalWeeks },
    modules: db.settings.modules,
    academic: db.settings.academic,
  });
});

route('GET', '/app/counts', (ctx) => {
  const user = requireAuth(ctx);
  const { db } = ctx;
  const counts = { unreadNotifications: db.notifications.filter((n) => n.user === user._id && !n.readAt).length };
  if (user.role === 'student') {
    const list = studentAssessments(db, user._id).map((a) => assessmentSummary(db, a, user._id));
    counts.assignmentsDue = list.filter((a) => ['todo', 'draft', 'late_open'].includes(a.myStatus)).length;
    counts.unreadNotices = db.notices.filter((n) => noticeVisibleTo(db, n, user) && !n.reads.includes(user._id)).length;
  }
  if (user.role === 'instructor') {
    const secIds = new Set(instructorSections(db, user._id).map((s) => s._id));
    const mine = new Set(db.assessments.filter((a) => a.sections.some((s) => secIds.has(s))).map((a) => a._id));
    counts.toGrade = db.submissions.filter((s) => mine.has(s.assessment) && s.status === 'submitted' && !s.grade).length;
  }
  if (user.role === 'admin') counts.pendingInvites = db.users.filter((u) => u.status === 'invited').length;
  return ok(counts);
});

route('GET', '/search', (ctx) => {
  const user = requireAuth(ctx);
  const { db, query } = ctx;
  const q = (query.q ?? '').trim();
  if (q.length < 2) return ok({ courses: [], assessments: [], resources: [] });
  const sections = user.role === 'student' ? studentSections(db, user._id) : user.role === 'instructor' ? instructorSections(db, user._id) : db.sections;
  const courseIds = new Set(sections.map((s) => s.course));
  const secIds = new Set(sections.map((s) => s._id));
  const courses = db.courses.filter((c) => (user.role === 'admin' || courseIds.has(c._id)) && (includesCI(c.title, q) || includesCI(c.code, q)));
  const assessments = db.assessments.filter((a) => a.sections.some((s) => secIds.has(s)) && a.status !== 'draft' && includesCI(a.title, q));
  const resources = db.resources.filter((r) => courseIds.has(r.course) && includesCI(r.title, q));
  return ok({
    courses: courses.slice(0, 5).map((c) => ({ _id: c._id, title: c.title, code: c.code })),
    assessments: assessments.slice(0, 5).map((a) => ({ _id: a._id, title: a.title, code: courseOf(db, a.course)?.code })),
    resources: resources.slice(0, 5).map((r) => ({ _id: r._id, title: r.title, code: courseOf(db, r.course)?.code })),
  });
});

/* ───────────── dashboards ───────────── */

route('GET', '/dashboard/student', (ctx) => {
  const user = requireAuth(ctx);
  if (user.role !== 'student') fail(403, 'Students only');
  const { db } = ctx;
  const sections = studentSections(db, user._id);
  const min = minAttendance(db);
  const today = istDateStr();

  const todaySessions = sessionsOn(db, sections, today).map((s) => {
    const attended = s._taken ? !s._taken.absent.includes(user._id) : null;
    return { ...stripPrivate(s), myAttendance: attended === null ? null : attended ? 'present' : 'absent' };
  });

  const all = studentAssessments(db, user._id).map((a) => assessmentSummary(db, a, user._id));
  const dueSoon = all
    .filter((a) => ['todo', 'draft', 'late_open', 'scheduled'].includes(a.myStatus))
    .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))
    .slice(0, 4);
  const recentGraded = all.filter((a) => a.myStatus === 'graded').sort((a, b) => new Date(b.dueAt) - new Date(a.dueAt)).slice(0, 1);

  let attended = 0;
  let held = 0;
  const alerts = [];
  let internalSum = 0;
  let internalMaxSum = 0;
  sections.forEach((s) => {
    const st = attendanceStats(db, s._id, user._id);
    attended += st.attended;
    held += st.held;
    if (st.percent !== null && st.percent < min) {
      const c = courseOf(db, s.course);
      alerts.push({ course: courseRef(c), percent: st.percent, needed: classesNeeded(st.attended, st.held, min) });
    }
    const im = internalMarks(db, s, user._id);
    if (im.internal !== null) {
      internalSum += im.internal;
      internalMaxSum += im.internalSoFarMax;
    }
  });

  const submittedCount = all.filter((a) => ['submitted', 'graded'].includes(a.myStatus)).length;
  const dueCount = all.filter((a) => a.myStatus !== 'scheduled').length;

  const continueLearning = sections.slice(0, 3).map((s) => {
    const course = courseOf(db, s.course);
    const p = db.progress.find((x) => x.user === user._id && x.course === course._id);
    const lessons = course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m.title })));
    const next = lessons.find((l) => !p?.completedLessons.includes(l._id)) ?? lessons[lessons.length - 1];
    return { course: courseRef(course), lesson: next ? { _id: next._id, title: next.title, type: next.type, durationMin: next.durationMin } : null };
  });

  const announcements = db.notices
    .filter((n) => noticeVisibleTo(db, n, user))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 3)
    .map((n) => ({ _id: n._id, title: n.title, createdAt: n.createdAt, isRead: n.reads.includes(user._id), requiresAck: n.requiresAck && !n.acks.includes(user._id), author: n.authorLabel ?? userRef(db, n.author)?.fullName }));

  return ok({
    today: todaySessions,
    dueSoon,
    recentGraded,
    attendanceAlerts: alerts,
    standing: {
      attendancePercent: held ? Math.round((attended / held) * 1000) / 10 : null,
      internalEarned: Math.round(internalSum * 10) / 10,
      internalReleasedMax: Math.round(internalMaxSum * 10) / 10,
      submitted: submittedCount,
      totalDue: dueCount,
    },
    continueLearning,
    announcements,
    minAttendancePercent: min,
  });
});

route('GET', '/dashboard/instructor', (ctx) => {
  const user = requireAuth(ctx);
  if (user.role !== 'instructor') fail(403, 'Instructors only');
  const { db } = ctx;
  const sections = instructorSections(db, user._id);
  const secIds = new Set(sections.map((s) => s._id));
  const min = minAttendance(db);
  const today = istDateStr();

  const assessments = db.assessments.filter((a) => a.sections.some((s) => secIds.has(s)));
  const queue = assessments
    .map((a) => {
      const subs = db.submissions.filter((s) => s.assessment === a._id && s.status === 'submitted');
      const ungraded = subs.filter((s) => !s.grade);
      const oldest = ungraded.map((s) => s.submittedAt).sort()[0] ?? null;
      return {
        assessmentId: a._id,
        title: a.title,
        course: courseRef(courseOf(db, a.course)),
        ungraded: ungraded.length,
        late: ungraded.filter((s) => s.isLate).length,
        graded: subs.length - ungraded.length,
        released: Boolean(a.gradesReleasedAt),
        oldestSubmittedAt: oldest,
      };
    })
    .filter((q) => q.ungraded > 0 || (!q.released && q.graded > 0))
    .sort((a, b) => b.ungraded - a.ungraded);

  let low = 0;
  let missingWork = 0;
  sections.forEach((s) => {
    s.students.forEach((sid) => {
      const st = attendanceStats(db, s._id, sid);
      if (st.percent !== null && st.percent < min) low += 1;
      const missing = assessments.filter((a) => a.sections.includes(s._id) && teachingStatus(a) === 'closed' && !submissionOf(db, a._id, sid)).length;
      if (missing >= 1) missingWork += 1;
    });
  });

  const classes = sections.map((s) => {
    const course = courseOf(db, s.course);
    const lessons = course.modules.flatMap((m) => m.lessons).length;
    const internalPercents = s.students
      .map((sid) => internalMarks(db, s, sid).percentOfReleased)
      .filter((x) => x !== null);
    const avg = internalPercents.length ? Math.round(internalPercents.reduce((n, x) => n + x, 0) / internalPercents.length) : null;
    return {
      sectionId: s._id,
      name: s.name,
      course: courseRef(course),
      studentCount: s.students.length,
      lessons,
      averagePercent: avg,
      attendance: weeklyAttendance(db, [s._id], 1)[0]?.percent ?? null,
    };
  });

  const upcoming = db.calendar
    .filter((e) => e.endsOn >= today)
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn))
    .slice(0, 4);

  return ok({
    today: sessionsOn(db, sections, today).map(stripPrivate),
    gradingQueue: queue.slice(0, 5),
    attention: { lowAttendance: low, missingWork, minAttendancePercent: min },
    classes,
    upcoming,
  });
});

route('GET', '/dashboard/admin', (ctx) => {
  const user = requireAuth(ctx);
  if (user.role !== 'admin') fail(403, 'Admins only');
  const { db } = ctx;
  const min = minAttendance(db);
  const today = istDateStr();
  const invited = db.users.filter((u) => u.status === 'invited');
  const noInstructor = db.sections.filter((s) => s.instructors.length === 0);
  const overCapacity = db.sections.filter((s) => s.students.length > s.capacity);
  const teaching = db.sections.filter((s) => !s.catalogueOnly);
  const lowStudents = new Set();
  teaching.forEach((s) =>
    s.students.forEach((sid) => {
      const st = attendanceStats(db, s._id, sid);
      if (st.percent !== null && st.percent < min) lowStudents.add(sid);
    }),
  );
  const closed = db.assessments.filter((a) => teachingStatus(a) === 'closed');
  const released = closed.filter((a) => a.gradesReleasedAt).length;

  const actions = [];
  if (invited.length) actions.push({ type: 'invites', title: `${invited.length} invited ${invited.length === 1 ? 'user hasn’t' : 'users haven’t'} signed in`, detail: invited.slice(0, 2).map((u) => u.fullName).join(', '), to: '/admin/users?status=invited' });
  noInstructor.forEach((s) => {
    const c = courseOf(db, s.course);
    actions.push({ type: 'no_instructor', title: `Assign an instructor to ${c.code} · ${s.name}`, detail: `${s.students.length} students can’t see course content`, to: '/admin/courses?status=no_instructor' });
  });
  overCapacity.forEach((s) => {
    const c = courseOf(db, s.course);
    actions.push({ type: 'over_capacity', title: `${c.code} · ${s.name} is over capacity`, detail: `${s.students.length} enrolled · capacity ${s.capacity}`, to: '/admin/courses?status=over_capacity' });
  });
  const drafts = db.courses.filter((c) => c.status === 'draft');
  drafts.forEach((c) => actions.push({ type: 'draft', title: `${c.code} ${c.title} is still a draft`, detail: 'Publish it or remove it from the catalogue', to: '/admin/courses?status=draft' }));

  return ok({
    kpis: {
      pendingInvites: invited.length,
      sectionsNeedingAttention: noInstructor.length + overCapacity.length,
      lowAttendanceStudents: lowStudents.size,
      totalStudents: db.users.filter((u) => u.role === 'student' && u.status !== 'suspended').length,
      releasedPercent: closed.length ? Math.round((released / closed.length) * 100) : 100,
      closedAssessments: closed.length,
      minAttendancePercent: min,
    },
    actions,
    calendar: db.calendar.filter((e) => e.endsOn >= today).sort((a, b) => a.startsOn.localeCompare(b.startsOn)).slice(0, 5),
    recentActivity: db.audit.slice(0, 6).map((l) => ({ ...l, actor: userRef(db, l.actor) })),
  });
});
