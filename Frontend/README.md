# StudyHub — Web (React + Vite)

Academic platform for colleges: courses, timetable & attendance, assignments & submissions, grading, gradebook, notices and admin tools — for **students, instructors and admins**. Campus services (fees, certificate requests) ship as a separate, switchable module.

- **Stack:** React 18 · Vite 5 · JavaScript (no TypeScript) · React Router 6 · TanStack Query 5 · Axios · Zod · CSS Modules + design tokens
- **Auth:** Google Sign-In (Gmail accounts). Only accounts registered by an admin can sign in. Sessions are httpOnly cookies issued by the Express API.
- **Demo mode:** `VITE_DEMO_MODE=true` runs the whole product with **no backend** — every API call is answered in the browser using the exact contract below.

---

## Table of contents

1. [Quick start](#1-quick-start)
2. [Environment variables](#2-environment-variables)
3. [Scripts](#3-scripts)
4. [Project structure](#4-project-structure)
5. [Architecture](#5-architecture)
6. [Demo mode](#6-demo-mode)
7. [Conventions](#7-conventions)
8. [Deployment](#8-deployment)
9. [Backend API contract (Express)](#9-backend-api-contract-express)
10. [Recommended Express backend layout](#10-recommended-express-backend-layout)

---

## 1. Quick start

Requirements: Node.js ≥ 18.18, npm ≥ 9.

```bash
npm install

# A) Demo — no backend needed
npm run dev:demo            # uses .env.demo → http://localhost:5173

# B) Real backend
cp .env.example .env.local  # set VITE_GOOGLE_CLIENT_ID, VITE_API_PROXY_TARGET
npm run dev
```

Demo accounts (shown in the sign-in picker): **Student** Digvijay Tripathy, **Instructors** Prof. Anita Sharma and Dr. Rakesh Mehta, **Admin** Ritu Mohanty. *Account menu → Reset demo data* restores the original dataset.

## 2. Environment variables

Vite only exposes variables prefixed with `VITE_`. Everything here ships to the browser — **never put secrets in these files.**

| Variable | Required | Default | Description |
|---|---|---|---|
| `VITE_DEMO_MODE` | no | `false` | `true` = no backend; the in-browser demo server answers all API calls. `false` = real API required. |
| `VITE_API_BASE_URL` | prod | `/api/v1` | Base URL of the Express API including `/api/v1`. Prefer same-origin (`/api/v1`) behind a reverse proxy so auth cookies work without third-party-cookie issues. |
| `VITE_API_PROXY_TARGET` | dev | — | Dev server proxy target for `/api` (e.g. `http://localhost:8000`). |
| `VITE_GOOGLE_CLIENT_ID` | prod | — | Google Identity Services **Web** OAuth client ID. Add your app origin(s) to *Authorised JavaScript origins*. |
| `VITE_APP_NAME` | no | `StudyHub` | Product name in UI and tab title. |
| `VITE_INSTITUTION_NAME` | no | `Your institution` | Shown in the sidebar and sign-in page. |
| `VITE_DEMO_LATENCY_MS` | no | `300` | Simulated network latency in demo mode. |

`npm run dev:demo` / `npm run build:demo` load `.env.demo`.

## 3. Scripts

| Command | Description |
|---|---|
| `npm run dev` | Dev server (real API). |
| `npm run dev:demo` | Dev server in demo mode. |
| `npm run build` | Production build to `dist/`. |
| `npm run build:demo` | Production build of the demo (static hosting, no backend). |
| `npm run preview` | Serve the built `dist/` locally. |
| `npm run lint` | ESLint (React, hooks, jsx-a11y). |
| `npm run format` | Prettier. |

## 4. Project structure

```
src/
├── main.jsx                 # bootstrap: installs demo server when VITE_DEMO_MODE=true, renders <App/>
├── App.jsx                  # QueryClient, Toasts, Router
├── app/
│   ├── router.jsx           # all routes (lazy-loaded pages), grouped by role
│   ├── guards.jsx           # RequireAuth, RequireRole, RequireModule, RedirectIfAuthenticated
│   ├── RootLayout.jsx       # AuthProvider (needs router) + ScrollRestoration
│   └── RouteError.jsx       # router error element (e.g. stale chunk after deploy)
├── api/endpoints.js         # one function per backend endpoint, grouped by domain
├── queries/                 # TanStack Query hooks + central query keys
├── context/AuthContext.jsx  # session state, Google sign-in, sign-out, expiry handling
├── config/                  # env, constants, paths, role navigation
├── lib/                     # http client (axios + refresh), ApiError, formatters, CSV/download, academic rules
├── hooks/                   # useForm (Zod), useUrlState, useDebounce, useMediaQuery, useOnlineStatus…
├── components/
│   ├── ui/                  # design-system primitives (Button, Badge, DataTable, Modal, Toast, Dropzone…)
│   ├── layout/              # AppShell, Sidebar, Topbar, Mobile app bar + tab bar, PageHeader, StickyActions
│   ├── common/              # domain-aware shared pieces (ListItem, AssessmentStatus, SectionPicker…)
│   ├── charts/              # dependency-free SVG charts
│   ├── auth/                # GoogleSignInButton, DemoAccountPicker
│   └── feedback/            # ErrorBoundary, OfflineBanner
├── pages/
│   ├── auth/                # SignIn
│   ├── student/             # Home, Courses, Course, Timetable, Assignments, Assignment, Grades, Resources, Fees, Requests
│   ├── instructor/          # Home, Attendance, Assessments, Editor, Grading queue, Grading workspace, Gradebook, Students, Resources
│   ├── admin/               # Overview, Users, Courses & sections, Calendar, Reports, Audit log, Settings
│   └── shared/              # Notices, Announcements, Profile, 403, 404
├── demo/                    # DEMO MODE ONLY — in-browser API (lazy-loaded, never in the main bundle)
│   ├── server.js            # axios adapter: routes requests, returns ApiResponse / ApiError
│   ├── core.js, router.js   # Express-like primitives (ok, fail, requireRole, paginate, validate)
│   ├── db.js, seed.js       # seeded dataset persisted in localStorage
│   └── handlers/            # one file per domain — mirrors the controllers the backend needs
└── styles/                  # tokens.css (design tokens), global.css
```

## 5. Architecture

**Data flow:** `page → queries hook → api/endpoints → lib/http (axios) → Express API`. Components never call axios directly.

**HTTP client (`src/lib/http.js`):**
- `withCredentials: true` — the server sets `accessToken` and `refreshToken` as httpOnly cookies. No tokens are stored in JavaScript or localStorage.
- Response envelope is unwrapped: helpers return `response.data.data`.
- Errors are normalised to `ApiError { status, message, errors[], requestId }`; `errors[]` items of shape `{ field, message }` map onto form fields.
- On **401**, one single-flight `POST /auth/refresh-token` is attempted, then the original request is replayed. If refresh fails, `studyhub:session-expired` fires and the user is sent to sign-in.

**Auth & RBAC:**
1. Google Identity Services returns an ID token (`credential`).
2. Frontend sends it to `POST /auth/google`.
3. Backend verifies it with `google-auth-library` (audience = your client ID), requires `email_verified`, checks the email domain against **Settings → Allowed domains** (default `gmail.com`), and looks up the user by email. Unknown emails get **403** — admins must invite people first.
4. Backend sets cookies and returns the user with a single `role`: `student | instructor | admin`.
5. Routes are guarded in the UI (`RequireRole`) **and** must be enforced on the API (`verifyJWT` + `authorizeRoles`). UI guards are UX only.

**State:** server state lives in TanStack Query (keys in `queries/keys.js`, hierarchical for targeted invalidation). UI state for filters, tabs and pagination lives in the URL (`useUrlState`) so views are shareable and survive refresh.

**Responsive:** ≥1280 px full sidebar · 768–1279 px icon rail · <768 px app bar + 5-tab bottom navigation + "More" sheet. Primary actions on mobile use `StickyActions`, so no action is hidden on small screens.

**Accessibility:** semantic landmarks, skip link, labelled icon buttons, focus-trapped dialogs, keyboard menus/tabs, status always as text + colour, visible focus ring, reduced-motion support.

**Times:** all dates are ISO-8601 UTC on the wire; the UI renders them in `Asia/Kolkata` with year and "IST" on deadlines.

## 6. Demo mode

With `VITE_DEMO_MODE=true`, `main.jsx` lazy-loads `src/demo/server.js` and installs it as the **axios adapter** on the same `http` instance. Nothing else changes: interceptors, error handling, refresh logic, query hooks and pages run exactly as in production.

- Responses use the same envelope, status codes, validation errors and pagination shape as the API below.
- Data is generated relative to "now" (deadlines in 2 days, classes today) and persisted in `localStorage` (`studyhub.demo.db`). Sign-in creates a demo session in `studyhub.demo.session` (standing in for cookies).
- Google sign-in is replaced by an account picker; it posts `{ credential: "demo:<email>" }` to the same `/auth/google` endpoint.
- Payments are simulated as successful; file uploads keep metadata only; downloads return placeholder files.
- With `VITE_DEMO_MODE=false` the demo code is never loaded (separate lazy chunk).

The handlers in `src/demo/handlers/*` are a working reference implementation of every controller the backend needs (validation rules, permission checks, side effects such as notifications and audit logs).

## 7. Conventions

- **Pages** compose; they don't fetch with axios. One page per route, default export, lazy-loaded.
- **URLs** come from `config/paths.js` via `toPath()`; never hard-code.
- **Forms** use `useForm(zodSchema, initial)`. Server field errors (`ApiError.fieldErrors`) appear inline automatically.
- **Mutations** show a toast on success and on error, and invalidate the narrowest query keys.
- **Every list** handles loading (skeleton), empty (explains what to do), error (retry) and permission states.
- **Copy:** buttons use verbs ("Submit for grading"), dates include weekday and IST for deadlines, numbers use Indian grouping (₹1,75,000).

## 8. Deployment

`npm run build` → static files in `dist/`. Serve them with SPA fallback (all unknown paths → `index.html`) and long-cache `assets/*` (hashed filenames).

**Recommended (same-origin cookies):** serve the SPA and proxy `/api` to Express under one domain (Nginx, Caddy, Vercel/Netlify rewrites). Example Nginx:

```nginx
location /api/ { proxy_pass http://127.0.0.1:8000; proxy_set_header Host $host; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; proxy_set_header X-Forwarded-Proto $scheme; }
location / { try_files $uri /index.html; }
location /assets/ { expires 1y; add_header Cache-Control "public, immutable"; }
```

If the API is on a different origin, set CORS `origin` to the exact frontend origin with `credentials: true`, and cookies with `SameSite=None; Secure`.

Recommended response headers: `Content-Security-Policy` allowing `https://accounts.google.com` (script, frame, connect) and your API origin, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`.

---

## 9. Backend API contract (Express)

### 9.1 Conventions

| Item | Value |
|---|---|
| Base URL | `/api/v1` |
| Format | JSON (`Content-Type: application/json`), uploads as `multipart/form-data` |
| IDs | MongoDB ObjectId strings in `_id` |
| Dates | ISO-8601 UTC strings (`2026-11-22T18:29:00.000Z`); calendar-only dates as `YYYY-MM-DD` (IST) |
| Auth | httpOnly cookies `accessToken` (short-lived, e.g. 15 min) and `refreshToken` (e.g. 8 h, from Settings). Also accept `Authorization: Bearer <accessToken>`. |
| CORS | `origin: <frontend origin>`, `credentials: true` |
| Request ID | Respond with `X-Request-Id` header (shown to users on errors as a reference) |

**Success envelope** (`ApiResponse`):

```json
{ "statusCode": 200, "data": { }, "message": "Success", "success": true }
```

**Error envelope** (`ApiError`, via a global error middleware):

```json
{ "statusCode": 400, "data": null, "message": "Validation failed", "success": false,
  "errors": [ { "field": "link", "message": "Enter a full URL starting with https://" } ] }
```

`errors[]` items with a `field` are shown next to that form field. Never include stack traces in production.

**Status codes used:** `200` OK · `201` Created · `400` validation · `401` not signed in / token expired · `403` signed in but not allowed (also: unregistered or suspended Google account) · `404` not found **or not visible to this user** · `409` conflict (state rule, duplicate) · `413` file too large · `429` rate limited · `500` server error.

**Pagination** (`mongoose-aggregate-paginate-v2` shape) for list endpoints that accept `page` & `limit` (max 100):

```json
{ "docs": [], "totalDocs": 128, "limit": 20, "page": 1, "totalPages": 7, "pagingCounter": 1,
  "hasPrevPage": false, "hasNextPage": true, "prevPage": null, "nextPage": 2 }
```

Some list endpoints add facet fields next to the pagination keys (e.g. `counts`, `departments`), documented per endpoint.

**Roles** — `student`, `instructor`, `admin`. "Auth" column: `public`, `any` (signed in), or the allowed roles. Visibility rules (e.g. a student only sees their own sections) are enforced server-side; out-of-scope resources return **404**.

### 9.2 Data models (Mongoose)

```text
User        { fullName, email (unique, lowercase), avatar, role: student|instructor|admin,
              status: active|invited|suspended, department, rollNo, program, batch, semester, section,
              phone, guardian { name, phone }, advisor, officeHours,
              academic { cgpa, lastSgpa, creditsEarned, creditsRequired, history[{ semester, sgpa, credits }] },
              notificationPrefs { email, push }, bookmarks [Resource], refreshToken (hashed), lastLoginAt, timestamps }
Term        { name, startsOn, endsOn, totalWeeks, isCurrent }
Course      { code (unique), title, credits, department, description, status: draft|published,
              modules [{ title, order, unlockAt, lessons [{ title, type: video|reading|pdf, durationMin, url }] }] }
Section     { course, term, name, instructors [User], students [User], capacity,
              schedule [{ day 0–6 (0=Sun), start "HH:mm", end "HH:mm", room, type }] }
Progress    { user, course, completedLessons [lessonId], lastLesson }                  unique(user, course)
Attendance  { section, date "YYYY-MM-DD", start "HH:mm", end, absent [User], excused [User], takenBy, takenAt }
                                                                                      unique(section, date, start)
Assessment  { title, type: assignment|quiz|lab|project, course, sections [Section], instructions,
              attachments [{ name, url, sizeBytes }], maxMarks, weight (% of internal),
              opensAt, dueAt, latePolicy { penaltyPerDay %, maxLateDays }, maxAttempts,
              rubric [{ title, description, maxPoints, levels [{ label, min, max }] }],
              status: draft|scheduled|published, gradesReleasedAt, createdBy }
Submission  { assessment, student, attempt, status: draft|submitted,
              files [{ name, sizeBytes, mimeType, url, publicId, uploadedAt }], link, note, integrityConfirmed,
              submittedAt, isLate, lateDays,
              grade { scores [{ criterion, points }], rawTotal, latePenalty, total, feedback, gradedBy, gradedAt } }
                                                                                      unique(assessment, student)
Resource    { title, type: pdf|video|link|paper, course, section, url, publicId, sizeBytes, durationMin, uploadedBy }
Notice      { title, body, category: academic|course|exam|department|event,
              audience { type: all|role|section, role, sections [Section] }, pinned, requiresAck,
              attachments, author, authorLabel, reads [User], acks [User] }
Notification{ user, title, body, link, readAt }
CalendarEvent { title, type: academic|exam|deadline|holiday|event, startsOn, endsOn, description, createdBy }
AuditLog    { actor, action ("domain.verb"), summary, ip, userAgent, createdAt }         (append-only)
Settings    { modules { campusServices }, auth { allowedDomains [], autoActivateInvited, sessionTimeoutHours },
              academic { attendanceMinPercent, internalMax, lateWindowDaysDefault }, updatedBy }   (singleton)
Fee         { student, title, amount (INR, integer rupees), dueDate, status: due|paid, paidAt, receiptNo, gatewayRef }
Request     { student, type: bonafide|transcript|id_card|noc, purpose, copies, status: submitted|in_review|ready|rejected }
```

**Derived rules the API must implement (see `src/demo/handlers/_lib.js`):**
- `closesAt = dueAt + latePolicy.maxLateDays days`.
- Student status for an assessment, in order: `scheduled` (not published or `opensAt` in future) → `graded` (submitted, graded **and** `gradesReleasedAt` set) → `submitted` → `todo`/`draft` (before `dueAt`) → `late_open` (before `closesAt`) → `missing`.
- Instructor status: `draft` → `scheduled` → `open` (until `closesAt`) → `closed`.
- Late penalty: `latePenalty = rawTotal × penaltyPerDay% × min(lateDays, maxLateDays)`, `total = max(0, rawTotal − latePenalty)` (1 decimal).
- Internal marks (released only): `internal = Σ(score/maxMarks × weight) / Σ(all weights) × internalMax`. Missing work in a released assessment counts as 0.
- Attendance: `percent = attended / held × 100`; classes needed to reach `min`: `ceil((min% × held − attended) / (1 − min%))`.
- **Students never receive grades (score, rubric scores, feedback) before release.**

### 9.3 Auth — `/auth`

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `POST /auth/google` | public | `{ "credential": "<Google ID token>" }` | `{ user, accessToken, refreshToken }` + sets both cookies | 400 missing credential · 401 invalid/expired token · 403 domain not allowed / not registered / suspended |
| `GET /auth/me` | any | — | `User` (public fields, no `refreshToken`) | 401 |
| `POST /auth/refresh-token` | refresh cookie | — (reads `refreshToken` cookie or body `{ refreshToken }`) | `{ accessToken, refreshToken }` + rotates cookies | 401 expired / reused (revoke all on reuse) |
| `POST /auth/logout` | any | — | `{}` + clears cookies, unsets stored refresh token | — |

Behaviour of `POST /auth/google`: verify ID token (`audience = GOOGLE_CLIENT_ID`, `email_verified === true`), lowercase email, check domain ∈ `settings.auth.allowedDomains`, find user by email; if `invited` → set `active`; update `lastLoginAt`; write audit `auth.login`. Cookie options: `{ httpOnly: true, secure: true, sameSite: 'lax' }` (`'none'` only for cross-site setups). Rate-limit this route.

Example 403: `{ "statusCode": 403, "message": "kavya@gmail.com isn’t registered with your institution. Ask your admin to invite you.", "errors": [], "success": false, "data": null }`

### 9.4 App shell — `/app`, `/search`

| Method & path | Auth | Request | Response `data` |
|---|---|---|---|
| `GET /app/config` | any | — | `{ term: { _id, name, startsOn, endsOn, week, totalWeeks }, modules: { campusServices }, academic: { attendanceMinPercent, internalMax, lateWindowDaysDefault } }` |
| `GET /app/counts` | any | — | `{ unreadNotifications }` plus by role — student: `assignmentsDue`, `unreadNotices`; instructor: `toGrade`; admin: `pendingInvites` |
| `GET /search?q=` | any | `q` ≥ 2 chars | `{ courses: [{ _id, title, code }], assessments: [{ _id, title, code }], resources: [{ _id, title, code }] }` (max 5 each, scoped to the user) |

### 9.5 Dashboards — `/dashboard`

| Method & path | Auth | Response `data` |
|---|---|---|
| `GET /dashboard/student` | student | `{ today: SessionToday[], dueSoon: AssessmentSummary[] (≤4), recentGraded: AssessmentSummary[], attendanceAlerts: [{ course, percent, needed }], standing: { attendancePercent, internalEarned, internalReleasedMax, submitted, totalDue }, continueLearning: [{ course, lesson: { _id, title, type, durationMin } }], announcements: [{ _id, title, createdAt, isRead, requiresAck, author }], minAttendancePercent }` |
| `GET /dashboard/instructor` | instructor | `{ today: SessionToday[], gradingQueue: QueueRow[] (≤5), attention: { lowAttendance, missingWork, minAttendancePercent }, classes: [{ sectionId, name, course, studentCount, lessons, averagePercent, attendance }], upcoming: CalendarEvent[] }` |
| `GET /dashboard/admin` | admin | `{ kpis: { pendingInvites, sectionsNeedingAttention, lowAttendanceStudents, totalStudents, releasedPercent, closedAssessments, minAttendancePercent }, actions: [{ type: invites|no_instructor|over_capacity|draft, title, detail, to }], calendar: CalendarEvent[], recentActivity: AuditLog[] }` |

`SessionToday = { sectionId, sectionName, course: { _id, code, title, credits }, date, start, end, startsAt, endsAt, room, type, instructor, studentCount, attendanceTaken, presentCount, myAttendance?: present|absent|null }`

`AssessmentSummary = { _id, title, type, course, opensAt, dueAt, closesAt, maxMarks, weight, myStatus, myScore, isLate, submittedAt }`

### 9.6 Courses — `/courses`

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `GET /courses` | student, instructor | — | `[{ _id, code, title, credits, department, section: { _id, name }, instructors: [UserRef], progress: { completed, total }, attendance: { attended, held, percent, belowMinimum } \| null, nextSession: { date, dayLabel, day, start, end, room, type } \| null, studentCount }]` | 403 admin (use `/sections`) |
| `GET /courses/:courseId` | student, instructor | — | `{ _id, code, title, credits, department, description, section: { _id, name, schedule[] }, instructors: [{ _id, fullName, email, officeHours, avatar }], modules: [{ _id, title, order, unlockAt, locked, lessons: [{ _id, title, type, durationMin, completed }] }], progress, resume: Lesson \| null, standing (student only): { internal, internalSoFarMax, internalMax, attendance: { attended, held, percent, minPercent, needed }, submitted, totalAssessments, nextDue, assessments: AssessmentSummary[] } }` | 404, 403 not enrolled |
| `PATCH /courses/:courseId/lessons/:lessonId/progress` | student | `{ "completed": true }` | `{ lessonId, completed }` | 400, 404 |
| `POST /courses` | admin | `{ code: "CS399", title, credits: 1–6, department, capacity: 1–500 }` | `201 { course, sectionId }` — creates a **draft** course with section A | 400, 409 duplicate code (`errors: [{ field: "code" }]`) |

### 9.7 Timetable & attendance

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `GET /timetable?weekStart=YYYY-MM-DD` | student, instructor | any date in the week (normalised to Monday) | `{ weekStart, days: [{ date, sessions: SessionToday[] }] }` (Mon–Sat) | — |
| `GET /attendance/me` | student | — | `{ minPercent, overall: { attended, held, percent }, courses: [{ _id, code, title, credits, sectionId, attended, held, percent, needed }] }` | — |
| `GET /attendance/sections/:sectionId/roll?date=&start=` | instructor (own section), admin | `date=YYYY-MM-DD`, `start=HH:mm` | `{ section, course, date, start, alreadyTaken, takenAt, students: [{ _id, fullName, rollNo, avatar, status: present\|absent\|excused }] }` | 400 bad/future date, 403, 404 |
| `POST /attendance/sections/:sectionId/sessions` | instructor (own section), admin | `{ date, start, records: [{ student, status: present\|absent\|excused }] }` | `201` (new) or `200` (update) `{ _id, present, absent }` | 400 unknown student/status/future date, 403 |

Upsert on `(section, date, start)`; audit `attendance.mark`.

### 9.8 Assessments — `/assessments`

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `GET /assessments` | student | `status=todo\|missing\|submitted\|graded\|upcoming\|all`, `courseId`, `search`, `page`, `limit` | Paginated `AssessmentSummary` | 400 invalid status |
| `GET /assessments/counts` | student | — | `{ all, todo, missing, submitted, graded, upcoming }` | — |
| `GET /assessments/teaching` | instructor | `sectionId?` | `[{ _id, title, type, course, sections: [{ _id, name }], maxMarks, weight, opensAt, dueAt, status: draft\|scheduled\|open\|closed, gradesReleased, counts: { eligible, submitted, graded, late } }]` | — |
| `GET /assessments/:id` | any (scoped) | — | `{ _id, title, type, course, sections, instructions, attachments, maxMarks, weight, opensAt, dueAt, closesAt, latePolicy, maxAttempts, rubric, createdBy, createdAt, gradesReleased, status, myStatus (student) }` — instructions hidden while `scheduled` for students | 404 |
| `POST /assessments` | instructor | `{ title, type, sectionIds[], instructions, maxMarks, weight, opensAt (ISO), dueAt (ISO), latePolicy: { penaltyPerDay, maxLateDays }, maxAttempts, rubric: [{ title, description, maxPoints }], publish: boolean }` | `201 { _id, status }` | 400 (Σ rubric ≠ maxMarks, dueAt ≤ opensAt, sections from different courses), 403 not own sections |
| `POST /assessments/:id/publish` | instructor (owner) | — | `{ _id, status }` + notifies students | 409 already published |
| `DELETE /assessments/:id` | instructor (owner) | — | `{}` | 409 only drafts can be deleted |

### 9.9 Submissions (student) — `/submissions/assessment/:assessmentId/me`

`Submission` returned to students:
`{ _id, status: draft|submitted, attempt, files: [{ _id, name, sizeBytes, mimeType, uploadedAt }], link, note, integrityConfirmed, submittedAt, isLate, lateDays, updatedAt, grade: null | { total, rawTotal, latePenalty, scores: [{ criterion, points }], feedback, gradedAt, gradedBy: UserRef } }` — `grade` is `null` until released.

| Method & path | Request | Response `data` | Errors |
|---|---|---|---|
| `GET …/me` | — | `Submission \| null` | 404 |
| `PATCH …/me` | `{ link?, note? }` — creates a draft, or a new attempt after a previous submission | `Submission` | 400 link not `https://…` / note > 2000 · 409 not open, closed, attempts used, already graded |
| `POST …/me/files` | `multipart/form-data`, field **`files`** (1–10 files, ≤ 50 MB each; allowed: zip, pdf, docx, pptx, png, jpg, jpeg, txt, ipynb) | `201 Submission` | 400, 409, 413 |
| `DELETE …/me/files/:fileId` | — | `Submission` | 404, 409 not a draft |
| `POST …/me/submit` | `{ "integrityConfirmed": true }` | `Submission` (`message`: "Submitted for grading" / "Submitted late") + receipt notification | 400 not confirmed / nothing attached · 409 closed / attempts used |

Store files in Cloudinary/S3 (`multer` → temp → upload → delete temp). Virus-scan uploads before they're shown to staff.

### 9.10 Grades (student) — `GET /grades/me`

Auth: student. Response `data`:
`{ cgpa, lastSgpa, creditsEarned, creditsRequired, history: [{ semester, sgpa, credits }], internalMax, courses: [{ _id, code, title, credits, sectionId, components: [{ assessmentId, title, type, maxMarks, weight, released, score }], internal, internalSoFarMax, internalMax, percentOfReleased, attendancePercent }], recentFeedback: [{ assessmentId, title, course, score, maxMarks, feedback, gradedBy, releasedAt, reevaluationClosesAt }] }`

### 9.11 Grading & gradebook (instructor)

| Method & path | Request | Response `data` | Errors |
|---|---|---|---|
| `GET /grading/queue` | — | `[{ assessmentId, title, type, course, dueAt, status, submitted, ungraded, late, graded, released, oldestSubmittedAt }]` | — |
| `GET /grading/assessments/:assessmentId/submissions` | — | `{ assessment: { _id, title, maxMarks, dueAt, rubric, latePolicy, course, gradesReleased, status }, submissions: [{ _id \| null, student: { _id, fullName, rollNo, avatar }, status: graded\|submitted\|draft\|not_submitted, submittedAt, isLate, lateDays, total }] }` | 403, 404 |
| `GET /grading/submissions/:submissionId` | — | `{ _id, student, attempt, files: [{ _id, name, sizeBytes, mimeType, url (signed, short-lived), preview: { filename, language, content } \| null }], link, note, submittedAt, isLate, lateDays, similarityPercent, grade: { scores, rawTotal, latePenalty, total, feedback, gradedAt } \| null }` | 404 |
| `PUT /grading/submissions/:submissionId/grade` | `{ scores: [{ criterion, points }], feedback, reason? }` — one score per rubric criterion, `0 ≤ points ≤ maxPoints`; `reason` **required** if grades already released | `{ total, rawTotal, latePenalty }` | 400 (`errors[].field` = criterion id or `reason`) |
| `GET /gradebook/:sectionId` | — | `{ section, course, internalMax, assessments: [{ _id, title, type, maxMarks, weight, dueAt, status, gradesReleased, submitted, graded }], students: [{ _id, fullName, rollNo, cells: { [assessmentId]: { state: graded\|submitted\|missing\|pending, score, isLate } }, internal, attendancePercent }], averages: { [assessmentId]: number }, classInternalAverage }` | 404 |
| `POST /gradebook/:sectionId/release` | `{ assessmentId }` | `{ released: true, notified }` — sets `gradesReleasedAt`, notifies students, audit `grade.release` | 409 already released / ungraded submissions remain |
| `GET /students?sectionId=&search=&flag=attention\|low_attendance&sort=rollNo\|attendance\|internal&page=` | (instructor own section, admin) | Paginated `[{ _id, fullName, rollNo, email, avatar, attendancePercent, internalPercent, submitted, totalAssessments, lastActiveAt, flags: string[] }]` + `attentionCount`, `lowAttendanceCount`, `minAttendancePercent` | 404 |

Grade changes after release must write audit `grade.change` with old → new and reason, and notify the student.

### 9.12 Sections (instructor & admin) — `/sections`

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `GET /sections/mine` | instructor | — | `[{ _id, name, course, studentCount, schedule[] }]` | — |
| `GET /sections` | admin | `search`, `department`, `status=ok\|no_instructor\|over_capacity\|draft\|attention`, `page` | Paginated `[{ _id, name, course: { _id, code, title, credits, department, status }, instructors: [UserRef], enrolled, capacity, status, courseOnly? }]` + `departments[]`, `attentionCount` | — |
| `PATCH /sections/:id` | admin | `{ instructorIds?: [userId], capacity?: 1–500, publishCourse?: true }` | `{ _id, status }` | 400 (non-instructor ids, invalid capacity, nothing to update) |

### 9.13 Resources — `/resources`

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `GET /resources` | any (scoped to user's courses) | `scope=all\|saved\|mine`, `type=pdf\|video\|link\|paper`, `courseId`, `search`, `page`, `limit` | Paginated `[{ _id, title, type, course, sizeBytes, durationMin, isExternal, uploadedBy, createdAt, isSaved, canDelete }]` + `facets: { all, saved }`, `typeCounts` | — |
| `PUT /resources/:id/bookmark` | any | — | `{ isSaved: true }` | 404 |
| `DELETE /resources/:id/bookmark` | any | — | `{ isSaved: false }` | 404 |
| `GET /resources/:id/download` | any | — | `{ url, filename, expiresIn }` — short-lived signed URL (or the external link) | 404 |
| `POST /resources` | instructor | `multipart/form-data`: `title`, `type`, `sectionId`, `file` (non-link) or `url` (link) | `201 Resource` + notifies section | 400, 403 |
| `DELETE /resources/:id` | instructor (uploader), admin | — | `{}` | 403, 404 |

### 9.14 Notices & notifications

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `GET /notices` | any | `unread=true`, `category`, `search`, `page` | Paginated `[{ _id, title, excerpt, category, pinned, requiresAck, author: { …UserRef, label }, audienceLabel, createdAt, isRead, acknowledgedAt, attachmentCount }]` + `counts: { all, unread }` (pinned first, then newest) | — |
| `GET /notices/:id` | any (audience) | — | Summary + `{ body, attachments }`; **marks as read** | 404 |
| `POST /notices/:id/acknowledge` | any (audience) | — | `{ acknowledgedAt }` | 400 not required, 404 |
| `POST /notices/read-all` | any | — | `{ updated }` | — |
| `GET /notices/authored` | instructor (own), admin (all) | — | Summary + `{ audienceCount, readCount, ackCount, canDelete }` | — |
| `POST /notices` | instructor, admin | `{ title, body, category, audience: { type: "all" } \| { type: "role", role: "student"\|"instructor" } \| { type: "section", sections: [id] }, requiresAck, pinned }` — instructors may only target their own sections; only admins can pin | `201` summary + notifies audience | 400, 403 |
| `DELETE /notices/:id` | author, admin | — | `{}` | 403, 404 |
| `GET /notifications?limit=20` | any | — | `{ items: [{ _id, title, body, link, readAt, createdAt }], unreadCount }` | — |
| `PATCH /notifications/read-all` | any | — | `{ updated }` | — |

### 9.15 Users & profile

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `PATCH /users/me` | any | `{ phone?, guardian?: { name, phone } (students), notificationPrefs?: { email, push } }` | `User` | 400 `phone`, `guardianPhone`, `guardianName` |
| `GET /users` | admin | `search` (name/email/roll), `role`, `status`, `department`, `page`, `limit` | Paginated `User[]` + `departments[]` | — |
| `GET /users/counts` | admin | — | `{ all, active, invited, suspended }` | — |
| `POST /users/invite` | admin | `{ users: [{ fullName, email, role, department?, rollNo? }] }` (≤ 500) | `201 { created: User[], skipped: [{ row, email, reason }] }` — per-row validation; never fails the whole batch for one bad row | 400 empty |
| `PATCH /users/:id` | admin | `{ role?, department?, fullName? }` | `User` | 400, 404, 409 removing your own admin role |
| `POST /users/bulk-status` | admin | `{ ids: [id], status: "active"\|"suspended", reason (required to suspend) }` | `{ updated }` — suspending revokes refresh tokens | 400, 409 own account |

Invited users become `active` on first successful Google sign-in.

### 9.16 Calendar, reports, audit, settings (admin)

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `GET /calendar?from=&to=` | any | `YYYY-MM-DD` bounds (optional) | `CalendarEvent[]` sorted by `startsOn` | — |
| `POST /calendar` | admin | `{ title, type, startsOn, endsOn, description? }` | `201 CalendarEvent` | 400 (`endsOn` before `startsOn`) |
| `DELETE /calendar/:id` | admin | — | `{}` | 404 |
| `GET /reports/overview?department=` | admin | — | `{ filters: { departments[] }, kpis: { averageAttendance, lowAttendanceStudents, onTimeSubmissionRate, avgFeedbackTurnaroundDays, minAttendancePercent }, attendanceTrend: [{ weekStart, label, percent, institution }], gradeDistribution: [{ grade: O\|A+\|A\|B+\|B\|C\|P\|F, count, percent }], departments: [{ department, students, sections, attendancePercent, avgInternalPercent, lowAttendance }], generatedAt }` | — |
| `GET /audit-logs` | admin | `action` (prefix, e.g. `grade`), `search`, `page` | Paginated `[{ _id, actor: UserRef, action, summary, ip, createdAt }]` + `actions[]` | — |
| `GET /settings` | admin | — | `Settings` + `updatedBy: UserRef`, `updatedAt` | — |
| `PATCH /settings` | admin | partial: `{ modules?: { campusServices }, auth?: { allowedDomains[], autoActivateInvited, sessionTimeoutHours: 1\|4\|8\|24\|72 }, academic?: { attendanceMinPercent: 50–100 } }` | `Settings` | 400 (`allowedDomains`, `sessionTimeoutHours`, `attendanceMinPercent`) |

Audit actions used: `auth.login`, `user.invite`, `user.update`, `user.status`, `section.update`, `course.create`, `attendance.mark`, `assessment.create|publish|delete`, `submission.submit`, `grade.release`, `grade.change`, `resource.create|delete`, `notice.create|delete`, `calendar.create|delete`, `settings.update`, `fee.paid`.

### 9.17 Campus services (module) — return **404** when `settings.modules.campusServices` is off

| Method & path | Auth | Request | Response `data` | Errors |
|---|---|---|---|---|
| `GET /fees/me` | student | — | `{ summary: { outstanding, paidThisYear, currency: "INR" }, items: [{ _id, title, amount, dueDate, status: due\|overdue\|paid, paidAt, receiptNo }] }` | — |
| `POST /fees/:feeId/checkout` | student | — | `{ checkoutUrl }` — hosted payment page (Razorpay Payment Links / PayU / Stripe Checkout). Mark paid **only** from the verified gateway webhook. | 404, 409 already paid |
| `GET /fees/:feeId/receipt` | student | — | `{ url, filename }` | 404 not paid |
| `GET /requests/me` | student | — | `[{ _id, type, purpose, copies, status, createdAt, updatedAt }]` | — |
| `POST /requests` | student | `{ type: bonafide\|transcript\|id_card\|noc, purpose, copies: 1–5 }` | `201 Request` | 400, 409 an open request of this type exists |

### 9.18 Demo-only endpoints (not implemented by the backend)

`GET /auth/demo-accounts` and `POST /demo/reset` exist only in `src/demo`.

---

## 10. Recommended Express backend layout

Matches the style the frontend expects (ApiResponse / ApiError / asyncHandler, JWT in cookies, `verifyJWT` + `authorizeRoles`).

```
studyhub-api/
├── .env                      # PORT, MONGODB_URI, CORS_ORIGIN, ACCESS_TOKEN_SECRET, ACCESS_TOKEN_EXPIRY=15m,
│                             # REFRESH_TOKEN_SECRET, REFRESH_TOKEN_EXPIRY=8h, GOOGLE_CLIENT_ID,
│                             # CLOUDINARY_*, PAYMENT_* , NODE_ENV
├── src/
│   ├── index.js              # dotenv, connectDB(), app.listen
│   ├── app.js                # helmet, cors({ origin: CORS_ORIGIN, credentials: true }), express.json({ limit: '1mb' }),
│   │                         # cookieParser(), request-id, rate limits, routes under /api/v1, errorHandler
│   ├── constants.js          # DB_NAME, ROLES, cookie options
│   ├── db/index.js
│   ├── models/               # user, term, course, section, progress, attendance, assessment, submission,
│   │                         # resource, notice, notification, calendarEvent, auditLog, settings, fee, request
│   ├── controllers/          # one per domain — mirror src/demo/handlers/*
│   ├── routes/               # auth.routes.js, courses.routes.js, … (one per section of §9)
│   ├── middlewares/
│   │   ├── auth.middleware.js      # verifyJWT (cookie or Bearer), authorizeRoles(...roles)
│   │   ├── multer.middleware.js    # disk storage, size/type limits
│   │   ├── validate.middleware.js  # zod/joi → ApiError(400, 'Validation failed', [{ field, message }])
│   │   └── error.middleware.js     # converts any error to the ApiError envelope; hides stack in production
│   ├── utils/
│   │   ├── ApiError.js       # class ApiError extends Error { statusCode, message, errors, success=false, data=null }
│   │   ├── ApiResponse.js    # class ApiResponse { statusCode, data, message, success = statusCode < 400 }
│   │   ├── asyncHandler.js
│   │   ├── cloudinary.js
│   │   ├── google.js         # OAuth2Client.verifyIdToken
│   │   ├── audit.js          # audit(req.user, action, summary)
│   │   └── notify.js
│   └── services/             # academic rules (status, late penalty, internal marks, attendance)
```

Implementation checklist:
- [ ] Every route behind `verifyJWT` except `POST /auth/google` and `POST /auth/refresh-token`; role checks via `authorizeRoles`.
- [ ] Scope every query to the caller (student → own sections; instructor → sections they teach); return 404 for out-of-scope ids.
- [ ] Rotate refresh tokens on every refresh; store a hash; revoke on logout, suspension and reuse.
- [ ] Validate all input; respond with `errors: [{ field, message }]`.
- [ ] Never expose ungraded or unreleased grades to students.
- [ ] Append-only audit log for the actions in §9.16.
- [ ] Indexes: `User.email` (unique), `Submission(assessment, student)` (unique), `Attendance(section, date, start)` (unique), `Notice.createdAt`, `AuditLog.createdAt`.
- [ ] Rate-limit `/auth/*`, uploads and invites.
