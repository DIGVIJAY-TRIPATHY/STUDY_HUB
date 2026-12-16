/**
 * Demo server primitives. These mirror the Express backend utilities
 * (ApiResponse, ApiError, asyncHandler, verifyJWT, authorizeRoles, aggregatePaginate)
 * so the browser sees byte-for-byte the same contract as production.
 */

export class DemoApiError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export const ok = (data, message = 'Success', statusCode = 200) => ({ statusCode, data, message });
export const created = (data, message = 'Created') => ok(data, message, 201);

export const fail = (statusCode, message, errors) => {
  throw new DemoApiError(statusCode, message, errors);
};

export function requireAuth(ctx) {
  if (!ctx.user) fail(401, 'Unauthorized request');
  if (ctx.user.status === 'suspended') fail(403, 'Your account is suspended. Contact your administrator.');
  return ctx.user;
}

export function requireRole(ctx, ...roles) {
  const user = requireAuth(ctx);
  if (!roles.includes(user.role)) fail(403, 'You do not have permission to perform this action');
  return user;
}

/** mongoose-aggregate-paginate-v2 compatible response. */
export function paginate(items, query, defaultLimit = 20) {
  const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || defaultLimit, 1), 100);
  const totalDocs = items.length;
  const totalPages = Math.max(Math.ceil(totalDocs / limit), 1);
  const page = Math.min(Math.max(Number.parseInt(query.page, 10) || 1, 1), totalPages);
  const start = (page - 1) * limit;
  return {
    docs: items.slice(start, start + limit),
    totalDocs,
    limit,
    page,
    totalPages,
    pagingCounter: start + 1,
    hasPrevPage: page > 1,
    hasNextPage: page < totalPages,
    prevPage: page > 1 ? page - 1 : null,
    nextPage: page < totalPages ? page + 1 : null,
  };
}

/** Zod-like minimal validation producing { field, message } errors (same shape as the API). */
export function validate(body, rules) {
  const errors = [];
  Object.entries(rules).forEach(([field, check]) => {
    const msg = check(body?.[field], body);
    if (msg) errors.push({ field, message: msg });
  });
  if (errors.length) fail(400, 'Validation failed', errors);
}

export const isNonEmpty = (label, max = 200) => (v) => {
  if (typeof v !== 'string' || !v.trim()) return `${label} is required`;
  if (v.length > max) return `${label} must be at most ${max} characters`;
  return null;
};

let counter = 0;
/** 24-hex ObjectId-like id. */
export function oid() {
  counter = (counter + 1) % 0xffffff;
  const ts = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const rnd = Array.from({ length: 10 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return ts + rnd + counter.toString(16).padStart(6, '0');
}

export const nowIso = () => new Date().toISOString();
export const includesCI = (hay, needle) => String(hay ?? '').toLowerCase().includes(String(needle ?? '').toLowerCase());
export const byId = (list, id) => list.find((x) => x._id === id);

/* ───── IST date helpers (the institution timezone) ───── */
const IST_OFFSET = 5.5 * 3600_000;
export const istDateStr = (d = new Date()) => new Date(new Date(d).getTime() + IST_OFFSET).toISOString().slice(0, 10);
export const istWeekday = (d = new Date()) => new Date(new Date(d).getTime() + IST_OFFSET).getUTCDay(); // 0 = Sun
export const istMinutes = (d = new Date()) => {
  const x = new Date(new Date(d).getTime() + IST_OFFSET);
  return x.getUTCHours() * 60 + x.getUTCMinutes();
};
/** "2026-11-17" + "09:00" (IST) → ISO string */
export function istToIso(dateStr, time = '00:00') {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - IST_OFFSET).toISOString();
}
export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function weekdayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
/** Monday (IST) of the week containing dateStr. */
export function mondayOf(dateStr) {
  const wd = weekdayOf(dateStr);
  return addDays(dateStr, wd === 0 ? -6 : 1 - wd);
}
export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
