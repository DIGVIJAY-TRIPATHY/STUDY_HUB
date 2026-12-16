import { route } from '../router';
import { created, fail, includesCI, isNonEmpty, oid, ok, paginate, requireRole, validate, nowIso } from '../core';
import { save } from '../db';
import { attendanceStats, audit, courseOf, internalMarks, minAttendance, publicUser, userRef, weeklyAttendance } from './_lib';

/* ───────────── users ───────────── */

route('GET', '/users', (ctx) => {
  requireRole(ctx, 'admin');
  const { db, query } = ctx;
  let list = db.users;
  if (query.role) list = list.filter((u) => u.role === query.role);
  if (query.status) list = list.filter((u) => u.status === query.status);
  if (query.department) list = list.filter((u) => u.department === query.department);
  if (query.search) list = list.filter((u) => includesCI(u.fullName, query.search) || includesCI(u.email, query.search) || includesCI(u.rollNo, query.search));
  list = [...list].sort((a, b) => a.fullName.localeCompare(b.fullName));
  const departments = [...new Set(db.users.map((u) => u.department).filter(Boolean))].sort();
  return ok({ ...paginate(list.map(publicUser), query, 20), departments });
});

route('GET', '/users/counts', (ctx) => {
  requireRole(ctx, 'admin');
  const u = ctx.db.users;
  return ok({ all: u.length, active: u.filter((x) => x.status === 'active').length, invited: u.filter((x) => x.status === 'invited').length, suspended: u.filter((x) => x.status === 'suspended').length });
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

route('POST', '/users/invite', (ctx) => {
  const admin = requireRole(ctx, 'admin');
  const { db, body } = ctx;
  if (!Array.isArray(body.users) || body.users.length === 0) fail(400, 'Add at least one person to invite');
  if (body.users.length > 500) fail(400, 'Invite at most 500 people at a time');
  const created_ = [];
  const skipped = [];
  body.users.forEach((row, i) => {
    const email = String(row.email ?? '').trim().toLowerCase();
    const fullName = String(row.fullName ?? '').trim();
    const role = row.role;
    const domain = email.split('@')[1];
    if (!EMAIL.test(email)) return skipped.push({ row: i + 1, email, reason: 'Invalid email' });
    if (!db.settings.auth.allowedDomains.includes(domain)) return skipped.push({ row: i + 1, email, reason: `@${domain} is not an allowed sign-in domain` });
    if (!fullName) return skipped.push({ row: i + 1, email, reason: 'Name is required' });
    if (!['student', 'instructor', 'admin'].includes(role)) return skipped.push({ row: i + 1, email, reason: 'Invalid role' });
    if (db.users.some((u) => u.email === email)) return skipped.push({ row: i + 1, email, reason: 'Already registered' });
    const u = { _id: oid(), fullName, email, role, department: String(row.department ?? '').trim() || null, rollNo: row.rollNo ? String(row.rollNo).trim() : null, status: 'invited', avatar: null, phone: null, guardian: null, notificationPrefs: { email: true, push: true }, bookmarks: [], lastLoginAt: null, createdAt: nowIso() };
    db.users.push(u);
    created_.push(publicUser(u));
    return null;
  });
  if (created_.length) audit(db, admin, 'user.invite', `Invited ${created_.length} user(s)`);
  save();
  return created({ created: created_, skipped }, created_.length ? `${created_.length} invited` : 'No one was invited');
});

route('PATCH', '/users/:id', (ctx) => {
  const admin = requireRole(ctx, 'admin');
  const { db, params, body } = ctx;
  const u = db.users.find((x) => x._id === params.id);
  if (!u) fail(404, 'User not found');
  const changes = [];
  if (body.role !== undefined) {
    if (!['student', 'instructor', 'admin'].includes(body.role)) fail(400, 'Validation failed', [{ field: 'role', message: 'Invalid role' }]);
    if (u._id === admin._id && body.role !== 'admin') fail(409, 'You can’t remove your own admin role');
    if (body.role !== u.role) changes.push(`role ${u.role} → ${body.role}`);
    u.role = body.role;
  }
  if (body.department !== undefined) {
    if (body.department !== u.department) changes.push(`department → ${body.department || '—'}`);
    u.department = String(body.department).trim() || null;
  }
  if (body.fullName !== undefined) {
    validate(body, { fullName: isNonEmpty('Name', 80) });
    u.fullName = body.fullName.trim();
  }
  if (changes.length) audit(db, admin, 'user.update', `${u.fullName}: ${changes.join('; ')}`);
  save();
  return ok(publicUser(u), 'User updated');
});

route('POST', '/users/bulk-status', (ctx) => {
  const admin = requireRole(ctx, 'admin');
  const { db, body } = ctx;
  if (!Array.isArray(body.ids) || !body.ids.length) fail(400, 'Select at least one user');
  if (!['active', 'suspended'].includes(body.status)) fail(400, 'Status must be active or suspended');
  if (body.status === 'suspended' && !String(body.reason ?? '').trim()) fail(400, 'Validation failed', [{ field: 'reason', message: 'A reason is required to suspend' }]);
  if (body.ids.includes(admin._id)) fail(409, 'You can’t change your own status');
  const users = body.ids.map((id) => db.users.find((u) => u._id === id)).filter(Boolean);
  users.forEach((u) => {
    if (body.status === 'active' && u.status === 'invited') return; // invited users activate on first sign-in
    u.status = body.status;
  });
  audit(db, admin, 'user.status', `${body.status === 'suspended' ? 'Suspended' : 'Reactivated'} ${users.map((u) => u.fullName).join(', ')}${body.reason ? ` — reason: ${body.reason}` : ''}`);
  save();
  return ok({ updated: users.length }, 'Status updated');
});

/* ───────────── calendar ───────────── */

route('GET', '/calendar', (ctx) => {
  const { db, user } = ctx;
  if (!user) fail(401, 'Unauthorized request');
  const from = ctx.query.from ?? '0000-01-01';
  const to = ctx.query.to ?? '9999-12-31';
  return ok(db.calendar.filter((e) => e.endsOn >= from && e.startsOn <= to).sort((a, b) => a.startsOn.localeCompare(b.startsOn)));
});

route('POST', '/calendar', (ctx) => {
  const admin = requireRole(ctx, 'admin');
  const { db, body } = ctx;
  validate(body, {
    title: isNonEmpty('Title', 120),
    type: (v) => (['academic', 'exam', 'deadline', 'holiday', 'event'].includes(v) ? null : 'Choose a type'),
    startsOn: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? null : 'Start date is required'),
    endsOn: (v, b) => (!/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? 'End date is required' : v < b.startsOn ? 'End date must be on or after the start date' : null),
  });
  const ev = { _id: oid(), title: body.title.trim(), type: body.type, startsOn: body.startsOn, endsOn: body.endsOn, description: String(body.description ?? '').trim(), createdBy: admin._id };
  db.calendar.push(ev);
  audit(db, admin, 'calendar.create', `Added calendar event “${ev.title}” (${ev.startsOn})`);
  save();
  return created(ev, 'Event added');
});

route('DELETE', '/calendar/:id', (ctx) => {
  const admin = requireRole(ctx, 'admin');
  const ev = ctx.db.calendar.find((e) => e._id === ctx.params.id);
  if (!ev) fail(404, 'Event not found');
  ctx.db.calendar = ctx.db.calendar.filter((e) => e._id !== ev._id);
  audit(ctx.db, admin, 'calendar.delete', `Removed calendar event “${ev.title}”`);
  save();
  return ok({}, 'Event removed');
});

/* ───────────── reports ───────────── */

const GRADE_BANDS = [['O', 90], ['A+', 80], ['A', 70], ['B+', 60], ['B', 50], ['C', 45], ['P', 40], ['F', 0]];

route('GET', '/reports/overview', (ctx) => {
  requireRole(ctx, 'admin');
  const { db, query } = ctx;
  const min = minAttendance(db);
  let sections = db.sections.filter((s) => !s.catalogueOnly);
  const allTeaching = sections;
  if (query.department) sections = sections.filter((s) => courseOf(db, s.course).department === query.department);

  let present = 0;
  let total = 0;
  const lowSet = new Set();
  sections.forEach((s) => {
    s.students.forEach((sid) => {
      const st = attendanceStats(db, s._id, sid);
      present += st.attended;
      total += st.held;
      if (st.percent !== null && st.percent < min) lowSet.add(sid);
    });
  });

  const secIds = new Set(sections.map((s) => s._id));
  const items = db.assessments.filter((a) => a.sections.some((s) => secIds.has(s)));
  const subs = db.submissions.filter((s) => items.some((a) => a._id === s.assessment) && s.status === 'submitted');
  const onTime = subs.filter((s) => !s.isLate).length;
  const graded = subs.filter((s) => s.grade && s.submittedAt);
  const turnaround = graded.length ? graded.reduce((n, s) => n + Math.max(0, new Date(s.grade.gradedAt) - new Date(s.submittedAt)), 0) / graded.length / 864e5 : null;

  const dist = Object.fromEntries(GRADE_BANDS.map(([g]) => [g, 0]));
  let n = 0;
  sections.forEach((s) =>
    s.students.forEach((sid) => {
      const im = internalMarks(db, s, sid);
      if (im.percentOfReleased === null) return;
      const band = GRADE_BANDS.find(([, cut]) => im.percentOfReleased >= cut)[0];
      dist[band] += 1;
      n += 1;
    }),
  );

  const departments = [...new Set(allTeaching.map((s) => courseOf(db, s.course).department))].sort();
  const byDept = departments.map((d) => {
    const ds = allTeaching.filter((s) => courseOf(db, s.course).department === d);
    const students = new Set(ds.flatMap((s) => s.students));
    let p = 0;
    let t = 0;
    const low = new Set();
    const internals = [];
    ds.forEach((s) =>
      s.students.forEach((sid) => {
        const st = attendanceStats(db, s._id, sid);
        p += st.attended;
        t += st.held;
        if (st.percent !== null && st.percent < min) low.add(sid);
        const im = internalMarks(db, s, sid);
        if (im.percentOfReleased !== null) internals.push(im.percentOfReleased);
      }),
    );
    return { department: d, students: students.size, sections: ds.length, attendancePercent: t ? Math.round((p / t) * 1000) / 10 : null, avgInternalPercent: internals.length ? Math.round(internals.reduce((x, y) => x + y, 0) / internals.length) : null, lowAttendance: low.size };
  });

  return ok({
    filters: { departments },
    kpis: {
      averageAttendance: total ? Math.round((present / total) * 1000) / 10 : null,
      lowAttendanceStudents: lowSet.size,
      onTimeSubmissionRate: subs.length ? Math.round((onTime / subs.length) * 1000) / 10 : null,
      avgFeedbackTurnaroundDays: turnaround === null ? null : Math.round(turnaround * 10) / 10,
      minAttendancePercent: min,
    },
    attendanceTrend: weeklyAttendance(db, sections.map((s) => s._id), 10).map((w, i) => ({ ...w, institution: weeklyAttendance(db, allTeaching.map((s) => s._id), 10)[i].percent })),
    gradeDistribution: GRADE_BANDS.map(([g]) => ({ grade: g, count: dist[g], percent: n ? Math.round((dist[g] / n) * 1000) / 10 : 0 })),
    departments: byDept,
    generatedAt: nowIso(),
  });
});

/* ───────────── audit log ───────────── */

route('GET', '/audit-logs', (ctx) => {
  requireRole(ctx, 'admin');
  const { db, query } = ctx;
  let list = db.audit;
  if (query.action) list = list.filter((l) => l.action.startsWith(query.action));
  if (query.search) list = list.filter((l) => includesCI(l.summary, query.search) || includesCI(userRef(db, l.actor)?.fullName, query.search));
  const actions = [...new Set(db.audit.map((l) => l.action.split('.')[0]))].sort();
  return ok({ ...paginate(list.map((l) => ({ ...l, actor: userRef(db, l.actor) })), query, 25), actions });
});

/* ───────────── settings ───────────── */

route('GET', '/settings', (ctx) => {
  requireRole(ctx, 'admin');
  const { db } = ctx;
  return ok({ ...db.settings, updatedBy: userRef(db, db.settings.updatedBy) });
});

route('PATCH', '/settings', (ctx) => {
  const admin = requireRole(ctx, 'admin');
  const { db, body } = ctx;
  const s = db.settings;
  const changes = [];
  if (body.modules) {
    if (typeof body.modules.campusServices === 'boolean' && body.modules.campusServices !== s.modules.campusServices) {
      s.modules.campusServices = body.modules.campusServices;
      changes.push(`${body.modules.campusServices ? 'Enabled' : 'Disabled'} module: Campus services`);
    }
  }
  if (body.auth) {
    if (body.auth.allowedDomains !== undefined) {
      const domains = [...new Set((body.auth.allowedDomains ?? []).map((d) => String(d).trim().toLowerCase().replace(/^@/, '')).filter(Boolean))];
      if (!domains.length) fail(400, 'Validation failed', [{ field: 'allowedDomains', message: 'Keep at least one allowed domain' }]);
      if (domains.some((d) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))) fail(400, 'Validation failed', [{ field: 'allowedDomains', message: 'Enter domains like gmail.com' }]);
      s.auth.allowedDomains = domains;
      changes.push(`Allowed domains: ${domains.join(', ')}`);
    }
    if (typeof body.auth.autoActivateInvited === 'boolean') s.auth.autoActivateInvited = body.auth.autoActivateInvited;
    if (body.auth.sessionTimeoutHours !== undefined) {
      const h = Number(body.auth.sessionTimeoutHours);
      if (![1, 4, 8, 24, 72].includes(h)) fail(400, 'Validation failed', [{ field: 'sessionTimeoutHours', message: 'Invalid timeout' }]);
      s.auth.sessionTimeoutHours = h;
    }
  }
  if (body.academic?.attendanceMinPercent !== undefined) {
    const v = Number(body.academic.attendanceMinPercent);
    if (!Number.isInteger(v) || v < 50 || v > 100) fail(400, 'Validation failed', [{ field: 'attendanceMinPercent', message: 'Use a whole number from 50 to 100' }]);
    if (v !== s.academic.attendanceMinPercent) changes.push(`Minimum attendance → ${v}%`);
    s.academic.attendanceMinPercent = v;
  }
  s.updatedAt = nowIso();
  s.updatedBy = admin._id;
  audit(db, admin, 'settings.update', changes.length ? changes.join('; ') : 'Updated settings');
  save();
  return ok({ ...s, updatedBy: userRef(db, s.updatedBy) }, 'Settings saved');
});

