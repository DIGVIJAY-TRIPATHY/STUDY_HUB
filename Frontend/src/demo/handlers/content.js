import { route } from '../router';
import { created, fail, includesCI, isNonEmpty, nowIso, oid, ok, paginate, requireAuth, requireRole, validate } from '../core';
import { save } from '../db';
import {
  audienceLabel, audit, courseOf, courseRef, instructorSections, noticeAudienceIds, noticeVisibleTo, notify, publicUser,
  sectionById, studentSections, userRef,
} from './_lib';

/* ───────────── resources ───────────── */

function visibleCourseIds(db, user) {
  if (user.role === 'admin') return new Set(db.courses.map((c) => c._id));
  const secs = user.role === 'student' ? studentSections(db, user._id) : instructorSections(db, user._id);
  return new Set(secs.map((s) => s.course));
}

function resourceDto(db, r, user) {
  return {
    _id: r._id,
    title: r.title,
    type: r.type,
    course: courseRef(courseOf(db, r.course)),
    sizeBytes: r.sizeBytes,
    durationMin: r.durationMin,
    isExternal: r.type === 'link',
    uploadedBy: userRef(db, r.uploadedBy),
    createdAt: r.createdAt,
    isSaved: (user.bookmarks ?? []).includes(r._id),
    canDelete: user.role === 'admin' || r.uploadedBy === user._id,
  };
}

route('GET', '/resources', (ctx) => {
  const user = requireAuth(ctx);
  const { db, query } = ctx;
  const courseIds = visibleCourseIds(db, user);
  let list = db.resources.filter((r) => courseIds.has(r.course));
  const facets = { all: list.length, saved: list.filter((r) => (user.bookmarks ?? []).includes(r._id)).length };
  const typeCounts = list.reduce((acc, r) => ({ ...acc, [r.type]: (acc[r.type] ?? 0) + 1 }), {});
  if (query.scope === 'saved') list = list.filter((r) => (user.bookmarks ?? []).includes(r._id));
  if (query.scope === 'mine') list = list.filter((r) => r.uploadedBy === user._id);
  if (query.type) list = list.filter((r) => r.type === query.type);
  if (query.courseId) list = list.filter((r) => r.course === query.courseId);
  if (query.search) list = list.filter((r) => includesCI(r.title, query.search));
  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return ok({ ...paginate(list.map((r) => resourceDto(db, r, user)), query, 15), facets, typeCounts });
});

function visibleResource(db, user, id) {
  const r = db.resources.find((x) => x._id === id);
  if (!r || !visibleCourseIds(db, user).has(r.course)) fail(404, 'Resource not found');
  return r;
}

route('PUT', '/resources/:id/bookmark', (ctx) => {
  const user = requireAuth(ctx);
  const r = visibleResource(ctx.db, user, ctx.params.id);
  user.bookmarks = [...new Set([...(user.bookmarks ?? []), r._id])];
  save();
  return ok({ isSaved: true }, 'Saved');
});

route('DELETE', '/resources/:id/bookmark', (ctx) => {
  const user = requireAuth(ctx);
  const r = visibleResource(ctx.db, user, ctx.params.id);
  user.bookmarks = (user.bookmarks ?? []).filter((x) => x !== r._id);
  save();
  return ok({ isSaved: false }, 'Removed from saved');
});

route('GET', '/resources/:id/download', (ctx) => {
  const user = requireAuth(ctx);
  const r = visibleResource(ctx.db, user, ctx.params.id);
  if (r.type === 'link') return ok({ url: r.url, filename: null });
  // Production returns a short-lived signed URL (Cloudinary/S3). Demo returns a small placeholder file.
  const text = `${r.title}\n\nThis is a demo placeholder. In production this link points to the uploaded file.`;
  const url = `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`;
  return ok({ url, filename: `${r.title.replace(/[^a-z0-9]+/gi, '_')}.txt`, expiresIn: 300 });
});

route('POST', '/resources', (ctx) => {
  const user = requireRole(ctx, 'instructor');
  const { db, body, files } = ctx;
  validate(body, {
    title: isNonEmpty('Title', 150),
    sectionId: (v) => (instructorSections(db, user._id).some((s) => s._id === v) ? null : 'Choose one of your sections'),
    type: (v) => (['pdf', 'video', 'link', 'paper'].includes(v) ? null : 'Choose a type'),
    url: (v, b) => (b.type === 'link' ? (/^https?:\/\/\S+$/i.test(v ?? '') ? null : 'Enter a full URL starting with https://') : null),
  });
  if (body.type !== 'link' && !files.length) fail(400, 'Validation failed', [{ field: 'file', message: 'Attach a file' }]);
  const section = sectionById(db, body.sectionId);
  const r = {
    _id: oid(),
    title: body.title.trim(),
    type: body.type,
    course: section.course,
    section: section._id,
    sizeBytes: files[0]?.file.size ?? 0,
    durationMin: null,
    url: body.type === 'link' ? body.url.trim() : null,
    uploadedBy: user._id,
    createdAt: nowIso(),
  };
  db.resources.unshift(r);
  notify(db, section.students, `New resource: ${r.title}`, courseOf(db, r.course).code, '/resources');
  audit(db, user, 'resource.create', `Shared “${r.title}” with ${courseOf(db, r.course).code} · ${section.name}`);
  save();
  return created(resourceDto(db, r, user), 'Resource shared');
});

route('DELETE', '/resources/:id', (ctx) => {
  const user = requireRole(ctx, 'instructor', 'admin');
  const r = visibleResource(ctx.db, user, ctx.params.id);
  if (user.role !== 'admin' && r.uploadedBy !== user._id) fail(403, 'You can only delete resources you shared');
  ctx.db.resources = ctx.db.resources.filter((x) => x._id !== r._id);
  audit(ctx.db, user, 'resource.delete', `Deleted resource “${r.title}”`);
  save();
  return ok({}, 'Resource deleted');
});

/* ───────────── notices ───────────── */

function noticeSummary(db, n, user) {
  return {
    _id: n._id,
    title: n.title,
    excerpt: n.body.length > 140 ? `${n.body.slice(0, 140).trim()}…` : n.body,
    category: n.category,
    pinned: n.pinned,
    requiresAck: n.requiresAck,
    author: { ...userRef(db, n.author), label: n.authorLabel ?? userRef(db, n.author)?.fullName },
    audienceLabel: audienceLabel(db, n),
    createdAt: n.createdAt,
    isRead: n.reads.includes(user._id),
    acknowledgedAt: n.acks.includes(user._id) ? n.createdAt : null,
    attachmentCount: n.attachments.length,
  };
}

route('GET', '/notices', (ctx) => {
  const user = requireAuth(ctx);
  const { db, query } = ctx;
  let list = db.notices.filter((n) => noticeVisibleTo(db, n, user));
  const counts = { all: list.length, unread: list.filter((n) => !n.reads.includes(user._id)).length };
  if (query.unread === 'true') list = list.filter((n) => !n.reads.includes(user._id));
  if (query.category) list = list.filter((n) => n.category === query.category);
  if (query.search) list = list.filter((n) => includesCI(n.title, query.search) || includesCI(n.body, query.search));
  list.sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.createdAt) - new Date(a.createdAt));
  return ok({ ...paginate(list.map((n) => noticeSummary(db, n, user)), query, 20), counts });
});

route('GET', '/notices/authored', (ctx) => {
  const user = requireRole(ctx, 'instructor', 'admin');
  const { db } = ctx;
  const list = db.notices
    .filter((n) => (user.role === 'admin' ? true : n.author === user._id))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((n) => {
      const audience = noticeAudienceIds(db, n);
      return { ...noticeSummary(db, n, user), audienceCount: audience.length, readCount: n.reads.filter((r) => audience.includes(r)).length, ackCount: n.acks.length, canDelete: user.role === 'admin' || n.author === user._id };
    });
  return ok(list);
});

route('GET', '/notices/:id', (ctx) => {
  const user = requireAuth(ctx);
  const { db, params } = ctx;
  const n = db.notices.find((x) => x._id === params.id);
  if (!n || !noticeVisibleTo(db, n, user)) fail(404, 'Notice not found');
  if (!n.reads.includes(user._id)) {
    n.reads.push(user._id);
    save();
  }
  return ok({ ...noticeSummary(db, n, user), body: n.body, attachments: n.attachments });
});

route('POST', '/notices/:id/acknowledge', (ctx) => {
  const user = requireAuth(ctx);
  const { db, params } = ctx;
  const n = db.notices.find((x) => x._id === params.id);
  if (!n || !noticeVisibleTo(db, n, user)) fail(404, 'Notice not found');
  if (!n.requiresAck) fail(400, 'This notice doesn’t need acknowledgement');
  if (!n.acks.includes(user._id)) n.acks.push(user._id);
  if (!n.reads.includes(user._id)) n.reads.push(user._id);
  save();
  return ok({ acknowledgedAt: nowIso() }, 'Acknowledged');
});

route('POST', '/notices/read-all', (ctx) => {
  const user = requireAuth(ctx);
  const { db } = ctx;
  let updated = 0;
  db.notices.forEach((n) => {
    if (noticeVisibleTo(db, n, user) && !n.reads.includes(user._id)) {
      n.reads.push(user._id);
      updated += 1;
    }
  });
  save();
  return ok({ updated }, 'All notices marked as read');
});

route('POST', '/notices', (ctx) => {
  const user = requireRole(ctx, 'instructor', 'admin');
  const { db, body } = ctx;
  validate(body, {
    title: isNonEmpty('Title', 150),
    body: isNonEmpty('Message', 5000),
    category: (v) => (['academic', 'course', 'exam', 'department', 'event'].includes(v) ? null : 'Choose a category'),
    audience: (v) => {
      if (!v || !['all', 'role', 'section'].includes(v.type)) return 'Choose an audience';
      if (v.type === 'section' && (!Array.isArray(v.sections) || !v.sections.length)) return 'Choose at least one section';
      if (v.type === 'role' && !['student', 'instructor'].includes(v.role)) return 'Choose a role';
      return null;
    },
  });
  if (user.role === 'instructor') {
    if (body.audience.type !== 'section') fail(403, 'Instructors can post to their own sections only');
    const mine = new Set(instructorSections(db, user._id).map((s) => s._id));
    if (!body.audience.sections.every((s) => mine.has(s))) fail(403, 'You can only post to your own sections');
  }
  const n = {
    _id: oid(),
    title: body.title.trim(),
    body: body.body.trim(),
    category: body.category,
    audience: body.audience.type === 'section' ? { type: 'section', sections: body.audience.sections } : body.audience.type === 'role' ? { type: 'role', role: body.audience.role } : { type: 'all' },
    pinned: Boolean(body.pinned) && user.role === 'admin',
    requiresAck: Boolean(body.requiresAck),
    attachments: [],
    author: user._id,
    reads: [user._id],
    acks: [],
    createdAt: nowIso(),
  };
  db.notices.unshift(n);
  notify(db, noticeAudienceIds(db, n).filter((x) => x !== user._id), `New notice: ${n.title}`, n.requiresAck ? 'Acknowledgement required' : audienceLabel(db, n), '/notices');
  audit(db, user, 'notice.create', `Posted notice “${n.title}” to ${audienceLabel(db, n)}`);
  save();
  return created(noticeSummary(db, n, user), 'Notice posted');
});

route('DELETE', '/notices/:id', (ctx) => {
  const user = requireRole(ctx, 'instructor', 'admin');
  const { db, params } = ctx;
  const n = db.notices.find((x) => x._id === params.id);
  if (!n) fail(404, 'Notice not found');
  if (user.role !== 'admin' && n.author !== user._id) fail(403, 'You can only delete your own notices');
  db.notices = db.notices.filter((x) => x._id !== n._id);
  audit(db, user, 'notice.delete', `Deleted notice “${n.title}”`);
  save();
  return ok({}, 'Notice deleted');
});

/* ───────────── notifications ───────────── */

route('GET', '/notifications', (ctx) => {
  const user = requireAuth(ctx);
  const { db, query } = ctx;
  const mine = db.notifications.filter((n) => n.user === user._id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const limit = Math.min(Number(query.limit) || 20, 50);
  return ok({ items: mine.slice(0, limit), unreadCount: mine.filter((n) => !n.readAt).length });
});

route('PATCH', '/notifications/read-all', (ctx) => {
  const user = requireAuth(ctx);
  const at = nowIso();
  let updated = 0;
  ctx.db.notifications.forEach((n) => {
    if (n.user === user._id && !n.readAt) {
      n.readAt = at;
      updated += 1;
    }
  });
  save();
  return ok({ updated }, 'Notifications marked as read');
});

/* ───────────── profile ───────────── */

route('PATCH', '/users/me', (ctx) => {
  const user = requireAuth(ctx);
  const { body } = ctx;
  const errors = [];
  if (body.phone !== undefined && body.phone !== null && body.phone !== '' && !/^\+?[0-9 ()-]{8,18}$/.test(body.phone)) errors.push({ field: 'phone', message: 'Enter a valid phone number' });
  if (body.guardian?.phone && !/^\+?[0-9 ()-]{8,18}$/.test(body.guardian.phone)) errors.push({ field: 'guardianPhone', message: 'Enter a valid phone number' });
  if (body.guardian?.name && body.guardian.name.length > 80) errors.push({ field: 'guardianName', message: 'Too long' });
  if (errors.length) fail(400, 'Validation failed', errors);
  if (body.phone !== undefined) user.phone = body.phone || null;
  if (body.guardian !== undefined && user.role === 'student') user.guardian = body.guardian?.name || body.guardian?.phone ? { name: body.guardian.name ?? '', phone: body.guardian.phone ?? '' } : null;
  if (body.notificationPrefs) user.notificationPrefs = { email: Boolean(body.notificationPrefs.email), push: Boolean(body.notificationPrefs.push) };
  save();
  return ok(publicUser(user), 'Profile updated');
});
