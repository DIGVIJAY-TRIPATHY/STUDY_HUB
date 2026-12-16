import { route } from '../router';
import { created, fail, includesCI, isNonEmpty, nowIso, oid, ok, paginate, requireAuth, requireRole, validate } from '../core';
import { save } from '../db';
import { PREVIEWS } from '../previews';
import {
  assessmentSummary, attendanceStats, audit, closesAt, courseOf, courseRef, instructorSections, internalMarks, minAttendance,
  notify, sectionById, studentAssessments, studentSections, studentStatus, submissionOf, teachingStatus, userRef,
} from './_lib';

const TABS = {
  todo: ['todo', 'draft', 'late_open'],
  missing: ['missing'],
  submitted: ['submitted'],
  graded: ['graded'],
  upcoming: ['scheduled'],
};

/* ───────────── student: assessments ───────────── */

route('GET', '/assessments', (ctx) => {
  const user = requireRole(ctx, 'student');
  const { db, query } = ctx;
  let list = studentAssessments(db, user._id).map((a) => assessmentSummary(db, a, user._id));
  if (query.status && query.status !== 'all') {
    const allowed = TABS[query.status];
    if (!allowed) fail(400, 'Invalid status filter');
    list = list.filter((a) => allowed.includes(a.myStatus));
  }
  if (query.courseId) list = list.filter((a) => a.course._id === query.courseId);
  if (query.search) list = list.filter((a) => includesCI(a.title, query.search) || includesCI(a.course.code, query.search));
  const desc = ['graded', 'submitted', 'missing'].includes(query.status);
  list.sort((a, b) => (desc ? new Date(b.dueAt) - new Date(a.dueAt) : new Date(a.dueAt) - new Date(b.dueAt)));
  return ok(paginate(list, query, 20));
});

route('GET', '/assessments/counts', (ctx) => {
  const user = requireRole(ctx, 'student');
  const list = studentAssessments(ctx.db, user._id).map((a) => assessmentSummary(ctx.db, a, user._id));
  const counts = { all: list.length };
  Object.entries(TABS).forEach(([k, v]) => {
    counts[k] = list.filter((a) => v.includes(a.myStatus)).length;
  });
  return ok(counts);
});

function assertCanSee(db, user, a) {
  if (user.role === 'admin') return;
  const secs = user.role === 'student' ? studentSections(db, user._id) : instructorSections(db, user._id);
  if (!secs.some((s) => a.sections.includes(s._id))) fail(404, 'Assessment not found');
  if (user.role === 'student' && a.status === 'draft') fail(404, 'Assessment not found');
}

route('GET', '/assessments/teaching', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, query } = ctx;
  const secs = instructorSections(db, user._id);
  const secIds = new Set(secs.map((s) => s._id));
  let list = db.assessments
    .filter((a) => a.sections.some((s) => secIds.has(s)))
    .map((a) => {
      const eligible = a.sections.reduce((n, sid) => n + (sectionById(db, sid)?.students.length ?? 0), 0);
      const subs = db.submissions.filter((s) => s.assessment === a._id && s.status === 'submitted');
      return {
        _id: a._id,
        title: a.title,
        type: a.type,
        course: courseRef(courseOf(db, a.course)),
        sections: a.sections.map((sid) => ({ _id: sid, name: sectionById(db, sid)?.name })),
        maxMarks: a.maxMarks,
        weight: a.weight,
        opensAt: a.opensAt,
        dueAt: a.dueAt,
        status: teachingStatus(a),
        gradesReleased: Boolean(a.gradesReleasedAt),
        counts: { eligible, submitted: subs.length, graded: subs.filter((s) => s.grade).length, late: subs.filter((s) => s.isLate).length },
      };
    });
  if (query.sectionId) list = list.filter((a) => a.sections.some((s) => s._id === query.sectionId));
  list.sort((a, b) => new Date(b.dueAt) - new Date(a.dueAt));
  return ok(list);
});

route('GET', '/assessments/:id', (ctx) => {
  const user = requireAuth(ctx);
  const { db, params } = ctx;
  const a = db.assessments.find((x) => x._id === params.id);
  if (!a) fail(404, 'Assessment not found');
  assertCanSee(db, user, a);
  const course = courseOf(db, a.course);
  const base = {
    _id: a._id,
    title: a.title,
    type: a.type,
    course: courseRef(course),
    sections: a.sections.map((sid) => ({ _id: sid, name: sectionById(db, sid)?.name })),
    instructions: a.instructions,
    attachments: a.attachments,
    maxMarks: a.maxMarks,
    weight: a.weight,
    opensAt: a.opensAt,
    dueAt: a.dueAt,
    closesAt: closesAt(a),
    latePolicy: a.latePolicy,
    maxAttempts: a.maxAttempts,
    rubric: a.rubric,
    createdBy: userRef(db, a.createdBy),
    createdAt: a.createdAt,
    gradesReleased: Boolean(a.gradesReleasedAt),
    status: teachingStatus(a),
  };
  if (user.role === 'student') {
    const { myStatus } = studentStatus(db, a, user._id);
    base.myStatus = myStatus;
    if (myStatus === 'scheduled') base.instructions = 'Instructions will be visible when this assessment opens.';
  }
  return ok(base);
});

/* ───────────── instructor: create / publish / delete ───────────── */

route('POST', '/assessments', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, body } = ctx;
  const mySecs = instructorSections(db, user._id);
  validate(body, {
    title: isNonEmpty('Title', 120),
    type: (v) => (['assignment', 'quiz', 'lab', 'project'].includes(v) ? null : 'Choose a type'),
    sectionIds: (v) => (Array.isArray(v) && v.length ? null : 'Choose at least one section'),
    instructions: isNonEmpty('Instructions', 5000),
    maxMarks: (v) => (Number(v) > 0 && Number(v) <= 1000 ? null : 'Max marks must be 1–1000'),
    weight: (v) => (Number(v) >= 0 && Number(v) <= 100 ? null : 'Weight must be 0–100'),
    opensAt: (v) => (v && !Number.isNaN(Date.parse(v)) ? null : 'Opening time is required'),
    dueAt: (v, b) => (!v || Number.isNaN(Date.parse(v)) ? 'Due time is required' : Date.parse(v) <= Date.parse(b.opensAt) ? 'Due time must be after the opening time' : null),
    rubric: (v, b) => {
      if (!Array.isArray(v) || !v.length) return 'Add at least one rubric criterion';
      const sum = v.reduce((n, r) => n + Number(r.maxPoints || 0), 0);
      return sum === Number(b.maxMarks) ? null : `Rubric points (${sum}) must add up to max marks (${b.maxMarks})`;
    },
  });
  const sections = body.sectionIds.map((sid) => mySecs.find((s) => s._id === sid));
  if (sections.some((s) => !s)) fail(403, 'You can only create assessments for your own sections');
  if (new Set(sections.map((s) => s.course)).size > 1) fail(400, 'All chosen sections must belong to the same course');
  const a = {
    _id: oid(),
    title: body.title.trim(),
    type: body.type,
    course: sections[0].course,
    sections: sections.map((s) => s._id),
    instructions: body.instructions.trim(),
    attachments: [],
    maxMarks: Number(body.maxMarks),
    weight: Number(body.weight),
    opensAt: new Date(body.opensAt).toISOString(),
    dueAt: new Date(body.dueAt).toISOString(),
    latePolicy: { penaltyPerDay: Math.min(Math.max(Number(body.latePolicy?.penaltyPerDay ?? 10), 0), 100), maxLateDays: Math.min(Math.max(Number(body.latePolicy?.maxLateDays ?? 2), 0), 14) },
    maxAttempts: Math.min(Math.max(Number(body.maxAttempts ?? 1), 1), 5),
    rubric: body.rubric.map((r) => {
      const pts = Number(r.maxPoints);
      return {
        _id: oid(),
        title: String(r.title ?? '').trim() || 'Criterion',
        description: String(r.description ?? '').trim(),
        maxPoints: pts,
        levels: [
          { label: 'Excellent', min: Math.ceil(pts * 0.9), max: pts },
          { label: 'Good', min: Math.ceil(pts * 0.65), max: Math.ceil(pts * 0.9) - 1 },
          { label: 'Needs work', min: 0, max: Math.ceil(pts * 0.65) - 1 },
        ],
      };
    }),
    status: body.publish ? 'published' : 'draft',
    gradesReleasedAt: null,
    createdBy: user._id,
    createdAt: nowIso(),
  };
  db.assessments.push(a);
  if (a.status === 'published') {
    const studentIds = [...new Set(sections.flatMap((s) => s.students))];
    notify(db, studentIds, `New ${a.type}: ${a.title}`, `${courseOf(db, a.course).code} · due ${new Date(a.dueAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })}`, `/assignments/${a._id}`);
  }
  audit(db, user, 'assessment.create', `${a.status === 'published' ? 'Published' : 'Saved draft'}: ${a.title} (${courseOf(db, a.course).code})`);
  save();
  return created({ _id: a._id, status: teachingStatus(a) }, a.status === 'published' ? 'Assessment published' : 'Draft saved');
});

function ownAssessment(db, user, id) {
  const a = db.assessments.find((x) => x._id === id);
  if (!a) fail(404, 'Assessment not found');
  const mine = new Set(instructorSections(db, user._id).map((s) => s._id));
  if (!a.sections.some((s) => mine.has(s))) fail(403, 'Not your assessment');
  return a;
}

route('POST', '/assessments/:id/publish', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, params } = ctx;
  const a = ownAssessment(db, user, params.id);
  if (a.status === 'published') fail(409, 'Already published');
  a.status = 'published';
  const studentIds = [...new Set(a.sections.flatMap((sid) => sectionById(db, sid).students))];
  notify(db, studentIds, `New ${a.type}: ${a.title}`, courseOf(db, a.course).code, `/assignments/${a._id}`);
  audit(db, user, 'assessment.publish', `Published ${a.title}`);
  save();
  return ok({ _id: a._id, status: teachingStatus(a) }, 'Assessment published');
});

route('DELETE', '/assessments/:id', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, params } = ctx;
  const a = ownAssessment(db, user, params.id);
  if (a.status !== 'draft') fail(409, 'Only drafts can be deleted. Published assessments are kept for the record.');
  db.assessments = db.assessments.filter((x) => x._id !== a._id);
  audit(db, user, 'assessment.delete', `Deleted draft ${a.title}`);
  save();
  return ok({}, 'Draft deleted');
});

/* ───────────── student: submissions ───────────── */

function submissionDto(db, a, sub) {
  if (!sub) return null;
  const released = Boolean(a.gradesReleasedAt);
  return {
    _id: sub._id,
    status: sub.status,
    attempt: sub.attempt,
    files: sub.files.map(({ previewKey: _p, ...f }) => f),
    link: sub.link,
    note: sub.note,
    integrityConfirmed: sub.integrityConfirmed,
    submittedAt: sub.submittedAt,
    isLate: sub.isLate,
    lateDays: sub.lateDays,
    updatedAt: sub.updatedAt,
    grade:
      released && sub.grade
        ? {
            total: sub.grade.total,
            rawTotal: sub.grade.rawTotal,
            latePenalty: sub.grade.latePenalty,
            scores: sub.grade.scores,
            feedback: sub.grade.feedback,
            gradedAt: sub.grade.gradedAt,
            gradedBy: userRef(db, sub.grade.gradedBy),
          }
        : null,
  };
}

function studentAssessment(ctx) {
  const user = requireRole(ctx, 'student');
  const a = ctx.db.assessments.find((x) => x._id === ctx.params.assessmentId);
  if (!a) fail(404, 'Assessment not found');
  assertCanSee(ctx.db, user, a);
  return { user, a };
}

function assertEditable(db, a, user) {
  const { myStatus, sub } = studentStatus(db, a, user._id);
  if (myStatus === 'scheduled') fail(409, 'This assessment hasn’t opened yet');
  if (myStatus === 'missing') fail(409, 'Submissions are closed for this assessment');
  if (sub?.status === 'submitted') {
    if (sub.attempt >= a.maxAttempts) fail(409, 'You have used all your attempts');
    if (sub.grade) fail(409, 'This submission has already been graded');
  }
  return sub;
}

function ensureDraft(db, a, user, sub) {
  if (sub && sub.status === 'draft') return sub;
  if (sub && sub.status === 'submitted') {
    // Starting a new attempt: keep previous files as a starting point.
    sub.status = 'draft';
    sub.attempt += 1;
    sub.submittedAt = null;
    sub.integrityConfirmed = false;
    return sub;
  }
  const fresh = { _id: oid(), assessment: a._id, student: user._id, attempt: 1, status: 'draft', files: [], link: '', note: '', integrityConfirmed: false, submittedAt: null, isLate: false, lateDays: 0, grade: null, createdAt: nowIso(), updatedAt: nowIso() };
  db.submissions.push(fresh);
  return fresh;
}

route('GET', '/submissions/assessment/:assessmentId/me', (ctx) => {
  const { user, a } = studentAssessment(ctx);
  return ok(submissionDto(ctx.db, a, submissionOf(ctx.db, a._id, user._id)));
});

route('PATCH', '/submissions/assessment/:assessmentId/me', (ctx) => {
  const { user, a } = studentAssessment(ctx);
  const { db, body } = ctx;
  if (body.link && !/^https?:\/\/\S+$/i.test(body.link)) fail(400, 'Validation failed', [{ field: 'link', message: 'Enter a full URL starting with https://' }]);
  if ((body.note ?? '').length > 2000) fail(400, 'Validation failed', [{ field: 'note', message: 'Keep the note under 2000 characters' }]);
  const sub = ensureDraft(db, a, user, assertEditable(db, a, user));
  if (body.link !== undefined) sub.link = String(body.link).trim();
  if (body.note !== undefined) sub.note = String(body.note);
  sub.updatedAt = nowIso();
  save();
  return ok(submissionDto(db, a, sub), 'Draft saved');
});

route('POST', '/submissions/assessment/:assessmentId/me/files', (ctx) => {
  const { user, a } = studentAssessment(ctx);
  const { db, files } = ctx;
  if (!files.length) fail(400, 'No files uploaded');
  if (files.some((f) => f.file.size > 50 * 1024 * 1024)) fail(413, 'Each file must be 50 MB or smaller');
  const sub = ensureDraft(db, a, user, assertEditable(db, a, user));
  if (sub.files.length + files.length > 10) fail(400, 'You can attach up to 10 files');
  files.forEach(({ file }) =>
    sub.files.push({ _id: oid(), name: file.name, sizeBytes: file.size, mimeType: file.type || 'application/octet-stream', uploadedAt: nowIso(), previewKey: 'text' }),
  );
  sub.updatedAt = nowIso();
  save();
  return created(submissionDto(db, a, sub), 'Files uploaded');
});

route('DELETE', '/submissions/assessment/:assessmentId/me/files/:fileId', (ctx) => {
  const { user, a } = studentAssessment(ctx);
  const { db, params } = ctx;
  const sub = assertEditable(db, a, user);
  if (!sub || sub.status !== 'draft') fail(409, 'Only draft files can be removed');
  const before = sub.files.length;
  sub.files = sub.files.filter((f) => f._id !== params.fileId);
  if (sub.files.length === before) fail(404, 'File not found');
  sub.updatedAt = nowIso();
  save();
  return ok(submissionDto(db, a, sub), 'File removed');
});

route('POST', '/submissions/assessment/:assessmentId/me/submit', (ctx) => {
  const { user, a } = studentAssessment(ctx);
  const { db, body } = ctx;
  if (body.integrityConfirmed !== true) fail(400, 'Validation failed', [{ field: 'integrityConfirmed', message: 'Please confirm this is your own work' }]);
  const sub = assertEditable(db, a, user);
  if (!sub || sub.status !== 'draft') fail(409, 'Nothing to submit — add your files first');
  if (!sub.files.length && !sub.link) fail(400, 'Add at least one file or a link before submitting');
  const now = new Date();
  const lateMs = now - new Date(a.dueAt);
  sub.status = 'submitted';
  sub.integrityConfirmed = true;
  sub.submittedAt = now.toISOString();
  sub.isLate = lateMs > 0;
  sub.lateDays = lateMs > 0 ? Math.ceil(lateMs / 864e5) : 0;
  sub.updatedAt = sub.submittedAt;
  const course = courseOf(db, a.course);
  notify(db, [user._id], `Submitted: ${a.title}`, `${course.code} · receipt ${sub._id.slice(-6).toUpperCase()}`, `/assignments/${a._id}`);
  audit(db, user, 'submission.submit', `Submitted ${a.title} (${course.code})${sub.isLate ? ` — ${sub.lateDays} day(s) late` : ''}`);
  save();
  return ok(submissionDto(db, a, sub), sub.isLate ? 'Submitted late' : 'Submitted for grading');
});

/* ───────────── student: grades ───────────── */

route('GET', '/grades/me', (ctx) => {
  const user = requireRole(ctx, 'student');
  const { db } = ctx;
  const academic = user.academic ?? {};
  const courses = studentSections(db, user._id).map((s) => {
    const c = courseOf(db, s.course);
    const im = internalMarks(db, s, user._id);
    return { ...courseRef(c), sectionId: s._id, ...im, attendancePercent: attendanceStats(db, s._id, user._id).percent };
  });
  const feedback = db.assessments
    .filter((a) => a.gradesReleasedAt)
    .map((a) => ({ a, sub: submissionOf(db, a._id, user._id) }))
    .filter(({ sub }) => sub?.grade && sub.status === 'submitted')
    .sort((x, y) => new Date(y.a.gradesReleasedAt) - new Date(x.a.gradesReleasedAt))
    .slice(0, 6)
    .map(({ a, sub }) => ({
      assessmentId: a._id,
      title: a.title,
      course: courseRef(courseOf(db, a.course)),
      score: sub.grade.total,
      maxMarks: a.maxMarks,
      feedback: sub.grade.feedback,
      gradedBy: userRef(db, sub.grade.gradedBy),
      releasedAt: a.gradesReleasedAt,
      reevaluationClosesAt: new Date(new Date(a.gradesReleasedAt).getTime() + 7 * 864e5).toISOString(),
    }));
  return ok({
    cgpa: academic.cgpa ?? null,
    lastSgpa: academic.lastSgpa ?? null,
    creditsEarned: academic.creditsEarned ?? 0,
    creditsRequired: academic.creditsRequired ?? 0,
    history: academic.history ?? [],
    internalMax: db.settings.academic.internalMax,
    courses,
    recentFeedback: feedback,
  });
});

/* ───────────── instructor: grading ───────────── */

route('GET', '/grading/queue', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db } = ctx;
  const secIds = new Set(instructorSections(db, user._id).map((s) => s._id));
  const rows = db.assessments
    .filter((a) => a.status !== 'draft' && a.sections.some((s) => secIds.has(s)))
    .map((a) => {
      const subs = db.submissions.filter((s) => s.assessment === a._id && s.status === 'submitted');
      const ungraded = subs.filter((s) => !s.grade);
      return {
        assessmentId: a._id,
        title: a.title,
        type: a.type,
        course: courseRef(courseOf(db, a.course)),
        dueAt: a.dueAt,
        status: teachingStatus(a),
        submitted: subs.length,
        ungraded: ungraded.length,
        late: ungraded.filter((s) => s.isLate).length,
        graded: subs.length - ungraded.length,
        released: Boolean(a.gradesReleasedAt),
        oldestSubmittedAt: ungraded.map((s) => s.submittedAt).sort()[0] ?? null,
      };
    })
    .filter((r) => r.submitted > 0)
    .sort((a, b) => b.ungraded - a.ungraded || new Date(b.dueAt) - new Date(a.dueAt));
  return ok(rows);
});

route('GET', '/grading/assessments/:assessmentId/submissions', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, params } = ctx;
  const a = ownAssessment(db, user, params.assessmentId);
  const studentIds = [...new Set(a.sections.flatMap((sid) => sectionById(db, sid).students))];
  const rows = studentIds
    .map((sid) => {
      const u = db.users.find((x) => x._id === sid);
      const sub = submissionOf(db, a._id, sid);
      const submitted = sub?.status === 'submitted';
      return {
        _id: submitted ? sub._id : null,
        student: { _id: u._id, fullName: u.fullName, rollNo: u.rollNo, avatar: u.avatar },
        status: submitted ? (sub.grade ? 'graded' : 'submitted') : sub?.status === 'draft' ? 'draft' : 'not_submitted',
        submittedAt: submitted ? sub.submittedAt : null,
        isLate: submitted ? sub.isLate : false,
        lateDays: submitted ? sub.lateDays : 0,
        total: sub?.grade?.total ?? null,
      };
    })
    .sort((x, y) => (x.student.rollNo ?? '').localeCompare(y.student.rollNo ?? ''));
  return ok({
    assessment: { _id: a._id, title: a.title, maxMarks: a.maxMarks, dueAt: a.dueAt, rubric: a.rubric, latePolicy: a.latePolicy, course: courseRef(courseOf(db, a.course)), gradesReleased: Boolean(a.gradesReleasedAt), status: teachingStatus(a) },
    submissions: rows,
  });
});

function ownSubmission(db, user, submissionId) {
  const sub = db.submissions.find((s) => s._id === submissionId);
  if (!sub || sub.status !== 'submitted') fail(404, 'Submission not found');
  const a = ownAssessment(db, user, sub.assessment);
  return { sub, a };
}

route('GET', '/grading/submissions/:submissionId', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, params } = ctx;
  const { sub } = ownSubmission(db, user, params.submissionId);
  const student = db.users.find((u) => u._id === sub.student);
  return ok({
    _id: sub._id,
    student: { _id: student._id, fullName: student.fullName, rollNo: student.rollNo },
    attempt: sub.attempt,
    files: sub.files.map((f) => ({ _id: f._id, name: f.name, sizeBytes: f.sizeBytes, mimeType: f.mimeType, url: null, preview: PREVIEWS[f.previewKey] ?? null })),
    link: sub.link,
    note: sub.note,
    submittedAt: sub.submittedAt,
    isLate: sub.isLate,
    lateDays: sub.lateDays,
    similarityPercent: 4 + (parseInt(sub._id.slice(-2), 16) % 14),
    grade: sub.grade ? { scores: sub.grade.scores, rawTotal: sub.grade.rawTotal, latePenalty: sub.grade.latePenalty, total: sub.grade.total, feedback: sub.grade.feedback, gradedAt: sub.grade.gradedAt } : null,
  });
});

route('PUT', '/grading/submissions/:submissionId/grade', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, params, body } = ctx;
  const { sub, a } = ownSubmission(db, user, params.submissionId);
  if (a.gradesReleasedAt && !body.reason) fail(400, 'Validation failed', [{ field: 'reason', message: 'Grades are released — give a reason for this change' }]);
  if (!Array.isArray(body.scores) || body.scores.length !== a.rubric.length) fail(400, 'Score every rubric criterion');
  const errors = [];
  const scores = a.rubric.map((r) => {
    const s = body.scores.find((x) => x.criterion === r._id);
    const pts = Number(s?.points);
    if (!s || !Number.isFinite(pts) || pts < 0 || pts > r.maxPoints) errors.push({ field: r._id, message: `0–${r.maxPoints}` });
    return { criterion: r._id, points: pts };
  });
  if (errors.length) fail(400, 'Validation failed', errors);
  if ((body.feedback ?? '').length > 5000) fail(400, 'Feedback is too long');
  const raw = scores.reduce((n, s) => n + s.points, 0);
  const penalty = sub.isLate ? Math.round(raw * (a.latePolicy.penaltyPerDay / 100) * Math.min(sub.lateDays, a.latePolicy.maxLateDays) * 10) / 10 : 0;
  const previous = sub.grade?.total ?? null;
  sub.grade = { scores, rawTotal: raw, latePenalty: penalty, total: Math.max(0, Math.round((raw - penalty) * 10) / 10), feedback: String(body.feedback ?? '').trim(), gradedBy: user._id, gradedAt: nowIso() };
  const student = db.users.find((u) => u._id === sub.student);
  if (a.gradesReleasedAt) {
    audit(db, user, 'grade.change', `Changed ${student.fullName}’s grade on ${a.title}: ${previous} → ${sub.grade.total} (reason: ${body.reason})`);
    notify(db, [student._id], `Grade updated: ${a.title}`, `${sub.grade.total} / ${a.maxMarks}`, '/grades');
  }
  save();
  return ok({ total: sub.grade.total, rawTotal: raw, latePenalty: penalty }, 'Grade saved');
});

/* ───────────── instructor: gradebook ───────────── */

route('GET', '/gradebook/:sectionId', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, params } = ctx;
  const section = sectionById(db, params.sectionId);
  if (!section || !section.instructors.includes(user._id)) fail(404, 'Section not found');
  const items = db.assessments.filter((a) => a.sections.includes(section._id) && a.status !== 'draft').sort((x, y) => new Date(x.dueAt) - new Date(y.dueAt));
  const assessments = items.map((a) => {
    const subs = db.submissions.filter((s) => s.assessment === a._id && s.status === 'submitted' && section.students.includes(s.student));
    return { _id: a._id, title: a.title, type: a.type, maxMarks: a.maxMarks, weight: a.weight, dueAt: a.dueAt, status: teachingStatus(a), gradesReleased: Boolean(a.gradesReleasedAt), submitted: subs.length, graded: subs.filter((s) => s.grade).length };
  });
  const students = section.students
    .map((sid) => db.users.find((u) => u._id === sid))
    .sort((x, y) => (x.rollNo ?? '').localeCompare(y.rollNo ?? ''))
    .map((u) => {
      const cells = {};
      items.forEach((a) => {
        const sub = submissionOf(db, a._id, u._id);
        const st = teachingStatus(a);
        let state = 'pending';
        if (sub?.status === 'submitted') state = sub.grade ? 'graded' : 'submitted';
        else if (st === 'closed') state = 'missing';
        cells[a._id] = { state, score: sub?.grade?.total ?? null, isLate: sub?.isLate ?? false };
      });
      const im = internalMarks(db, section, u._id);
      // Gradebook shows staff the provisional internal including unreleased grades.
      const totalWeight = items.reduce((n, a) => n + a.weight, 0) || 100;
      let earned = 0;
      let counted = 0;
      items.forEach((a) => {
        const c = cells[a._id];
        if (c.state === 'graded') {
          earned += (c.score / a.maxMarks) * a.weight;
          counted += a.weight;
        } else if (c.state === 'missing') counted += a.weight;
      });
      return {
        _id: u._id,
        fullName: u.fullName,
        rollNo: u.rollNo,
        cells,
        internal: counted ? Math.round(((earned / totalWeight) * im.internalMax) * 10) / 10 : null,
        attendancePercent: attendanceStats(db, section._id, u._id).percent,
      };
    });
  const averages = {};
  items.forEach((a) => {
    const vals = students.map((s) => s.cells[a._id]).filter((c) => c.state === 'graded').map((c) => c.score);
    averages[a._id] = vals.length ? Math.round((vals.reduce((n, x) => n + x, 0) / vals.length) * 10) / 10 : null;
  });
  const internals = students.map((s) => s.internal).filter((x) => x !== null);
  return ok({
    section: { _id: section._id, name: section.name },
    course: courseRef(courseOf(db, section.course)),
    internalMax: db.settings.academic.internalMax,
    assessments,
    students,
    averages,
    classInternalAverage: internals.length ? Math.round((internals.reduce((n, x) => n + x, 0) / internals.length) * 10) / 10 : null,
  });
});

route('POST', '/gradebook/:sectionId/release', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, params, body } = ctx;
  const section = sectionById(db, params.sectionId);
  if (!section || !section.instructors.includes(user._id)) fail(404, 'Section not found');
  const a = db.assessments.find((x) => x._id === body.assessmentId && x.sections.includes(section._id));
  if (!a) fail(404, 'Assessment not found');
  if (a.gradesReleasedAt) fail(409, 'Grades are already released');
  const subs = db.submissions.filter((s) => s.assessment === a._id && s.status === 'submitted');
  const ungraded = subs.filter((s) => !s.grade).length;
  if (ungraded) fail(409, `${ungraded} submission(s) still need a grade before release`);
  a.gradesReleasedAt = nowIso();
  const course = courseOf(db, a.course);
  notify(db, section.students, `Grade released: ${a.title}`, course.code, '/grades');
  audit(db, user, 'grade.release', `Released grades: ${a.title} (${course.code} · ${section.name})`);
  save();
  return ok({ released: true, notified: section.students.length }, 'Grades released');
});

/* ───────────── instructor: roster ───────────── */

route('GET', '/students', (ctx) => {
  const user = requireRole(ctx, 'instructor', 'admin');
  const { db, query } = ctx;
  const section = sectionById(db, query.sectionId);
  if (!section || (user.role === 'instructor' && !section.instructors.includes(user._id))) fail(404, 'Section not found');
  const min = minAttendance(db);
  const items = db.assessments.filter((a) => a.sections.includes(section._id) && a.status !== 'draft');
  const closed = items.filter((a) => teachingStatus(a) === 'closed');
  let rows = section.students.map((sid) => {
    const u = db.users.find((x) => x._id === sid);
    const att = attendanceStats(db, section._id, sid);
    const im = internalMarks(db, section, sid);
    const submitted = items.filter((a) => submissionOf(db, a._id, sid)?.status === 'submitted').length;
    const missing = closed.filter((a) => submissionOf(db, a._id, sid)?.status !== 'submitted').length;
    const flags = [];
    if (att.percent !== null && att.percent < min) flags.push(`Attendance ${Math.round(att.percent)}%`);
    if (missing >= 1) flags.push(`${missing} missing`);
    if (im.percentOfReleased !== null && im.percentOfReleased < 60) flags.push(`Internal ${Math.round(im.percentOfReleased)}%`);
    return { _id: u._id, fullName: u.fullName, rollNo: u.rollNo, email: u.email, avatar: u.avatar, attendancePercent: att.percent, internalPercent: im.percentOfReleased, submitted, totalAssessments: items.filter((a) => teachingStatus(a) !== 'scheduled').length, lastActiveAt: u.lastLoginAt, flags };
  });
  const attentionCount = rows.filter((r) => r.flags.length).length;
  const lowAttendanceCount = rows.filter((r) => r.attendancePercent !== null && r.attendancePercent < min).length;
  if (query.search) rows = rows.filter((r) => includesCI(r.fullName, query.search) || includesCI(r.rollNo, query.search));
  if (query.flag === 'attention') rows = rows.filter((r) => r.flags.length);
  if (query.flag === 'low_attendance') rows = rows.filter((r) => r.attendancePercent !== null && r.attendancePercent < min);
  const sort = query.sort ?? 'rollNo';
  rows.sort((a, b) => (sort === 'attendance' ? (a.attendancePercent ?? 0) - (b.attendancePercent ?? 0) : sort === 'internal' ? (a.internalPercent ?? 0) - (b.internalPercent ?? 0) : (a.rollNo ?? '').localeCompare(b.rollNo ?? '')));
  return ok({ ...paginate(rows, query, 25), attentionCount, lowAttendanceCount, minAttendancePercent: min });
});
