/**
 * Deterministic demo dataset. All dates are generated relative to "now" so the demo
 * always looks current (deadlines in 2 days, classes today, etc.).
 * Shapes match the MongoDB models documented in README.md.
 */
import { addDays, istDateStr, istToIso, mondayOf } from './core';

/* Seeded PRNG so every reset produces the same story. */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let seq = 0;
const id = (prefix) => {
  seq += 1;
  return `${prefix}${seq.toString(16).padStart(24 - prefix.length, '0')}`;
};

const FIRST = ['Aarav', 'Ananya', 'Bhavesh', 'Isha', 'Kabir', 'Meera', 'Riya', 'Rohan', 'Sneha', 'Vikram', 'Aditi', 'Arjun', 'Diya', 'Harsh', 'Kavya', 'Manav', 'Nisha', 'Om', 'Pooja', 'Rahul', 'Saanvi', 'Tanmay', 'Uday', 'Vani', 'Yash', 'Zoya', 'Neel', 'Prisha', 'Reyansh', 'Siddharth', 'Tara', 'Ved', 'Anika', 'Dev', 'Ira', 'Krish', 'Lavanya', 'Mihir', 'Nandini'];
const LAST = ['Mehta', 'Singh', 'Patel', 'Rao', 'Sen', 'Nair', 'Das', 'Gupta', 'Pillai', 'Kumar', 'Mishra', 'Panda', 'Sahoo', 'Iyer', 'Jena', 'Bose', 'Reddy', 'Joshi', 'Mohanty', 'Behera'];

export function createSeed() {
  seq = 0;
  const rand = mulberry32(20261117);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const now = new Date();
  const nowIso = now.toISOString();
  const today = istDateStr(now);
  const thisMonday = mondayOf(today);
  const termStart = addDays(thisMonday, -14 * 7);
  // Never produce timestamps in the future (e.g. "today 18:00" when it's 09:00 now).
  const daysAgo = (n, time = '10:00') => {
    const iso = istToIso(addDays(today, -n), time);
    return new Date(iso) > now ? new Date(now.getTime() - (20 + n * 7) * 60_000).toISOString() : iso;
  };
  const daysAhead = (n, time = '23:59') => istToIso(addDays(today, n), time);
  /** IST date + time, clamped so it's never in the future. */
  const pastIso = (dateStr, time) => {
    const iso = istToIso(dateStr, time);
    return new Date(iso) > now ? new Date(now.getTime() - 45 * 60_000).toISOString() : iso;
  };
  const fmtDay = (dateStr) => new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${dateStr}T00:00:00Z`));

  /* ───────────── users ───────────── */
  const users = [];
  const mkUser = (u) => {
    const user = {
      _id: id('u'),
      avatar: null,
      status: 'active',
      phone: null,
      guardian: null,
      notificationPrefs: { email: true, push: true },
      bookmarks: [],
      lastLoginAt: daysAgo(Math.floor(rand() * 5), '09:30'),
      createdAt: istToIso(addDays(termStart, -60), '10:00'),
      ...u,
    };
    users.push(user);
    return user;
  };

  const admin = mkUser({ fullName: 'Ritu Mohanty', email: 'ritu.mohanty.demo@gmail.com', role: 'admin', department: 'Academic office' });
  const anita = mkUser({ fullName: 'Prof. Anita Sharma', email: 'anita.sharma.demo@gmail.com', role: 'instructor', department: 'CSE', officeHours: 'Wed 15:00–16:00 · Room B-214' });
  const mehta = mkUser({ fullName: 'Dr. Rakesh Mehta', email: 'rakesh.mehta.demo@gmail.com', role: 'instructor', department: 'CSE', officeHours: 'Mon 16:00–17:00 · Room B-108' });
  const nayak = mkUser({ fullName: 'Dr. Sunita Nayak', email: 'sunita.nayak.demo@gmail.com', role: 'instructor', department: 'Mathematics', officeHours: 'Thu 15:00–16:00 · Room M-12' });
  const kar = mkUser({ fullName: 'Dr. Prakash Kar', email: 'prakash.kar.demo@gmail.com', role: 'instructor', department: 'CSE', officeHours: 'Fri 14:00–15:00 · Room B-302' });
  const sahoo = mkUser({ fullName: 'Dr. Sunil Sahoo', email: 'sunil.sahoo.demo@gmail.com', role: 'instructor', department: 'ECE', officeHours: 'Tue 15:00–16:00 · Room E-04' });
  mkUser({ fullName: 'Dr. Arjun Rao', email: 'arjun.rao.demo@gmail.com', role: 'instructor', department: 'Mathematics', status: 'invited', lastLoginAt: null });

  const me = mkUser({
    fullName: 'Digvijay Tripathy',
    email: 'digvijay.tripathy.demo@gmail.com',
    role: 'student',
    department: 'CSE',
    rollNo: '2305048',
    program: 'B.Tech, Computer Science & Engineering',
    batch: '2023–2027',
    semester: 5,
    section: 'A',
    phone: '+91 98765 43842',
    guardian: { name: 'S. Tripathy', phone: '+91 94370 21210' },
    advisor: 'Dr. Rakesh Mehta',
    academic: {
      cgpa: 8.62,
      lastSgpa: 8.91,
      creditsEarned: 86,
      creditsRequired: 160,
      history: [
        { semester: 1, sgpa: 8.21, credits: 21 },
        { semester: 2, sgpa: 8.37, credits: 22 },
        { semester: 3, sgpa: 8.57, credits: 22 },
        { semester: 4, sgpa: 8.91, credits: 21 },
      ],
    },
    lastLoginAt: daysAgo(0, '08:41'),
  });

  const cse = [me];
  for (let i = 0; i < 39; i += 1) {
    const first = FIRST[i % FIRST.length];
    const last = LAST[(i * 7) % LAST.length];
    const roll = `23050${String(i + 1).padStart(2, '0')}`;
    cse.push(
      mkUser({
        fullName: `${first} ${last}`,
        email: `${first}.${last}.${roll}.demo@gmail.com`.toLowerCase(),
        role: 'student',
        department: 'CSE',
        rollNo: roll,
        program: 'B.Tech, Computer Science & Engineering',
        batch: '2023–2027',
        semester: 5,
        section: 'A',
        academic: { cgpa: Number((6.5 + rand() * 3).toFixed(2)), lastSgpa: Number((6.5 + rand() * 3).toFixed(2)), creditsEarned: 86, creditsRequired: 160, history: [] },
      }),
    );
  }
  const ece = [];
  for (let i = 0; i < 22; i += 1) {
    const first = FIRST[(i * 3 + 5) % FIRST.length];
    const last = LAST[(i * 3 + 2) % LAST.length];
    const roll = `23060${String(i + 1).padStart(2, '0')}`;
    ece.push(
      mkUser({
        fullName: `${first} ${last}`,
        email: `${first}.${last}.${roll}.demo@gmail.com`.toLowerCase(),
        role: 'student',
        department: 'ECE',
        rollNo: roll,
        program: 'B.Tech, Electronics & Communication',
        batch: '2023–2027',
        semester: 5,
        section: 'A',
        status: i === 3 ? 'suspended' : i > 18 ? 'invited' : 'active',
        lastLoginAt: i > 18 ? null : daysAgo(Math.floor(rand() * 9), '11:00'),
        academic: { cgpa: Number((6.5 + rand() * 3).toFixed(2)), lastSgpa: null, creditsEarned: 84, creditsRequired: 160, history: [] },
      }),
    );
  }

  /* ───────────── term, courses, sections ───────────── */
  const term = {
    _id: 'term-2026-27-odd',
    name: 'Odd semester 2026–27',
    startsOn: termStart,
    endsOn: addDays(termStart, 18 * 7 - 1),
    totalWeeks: 18,
    isCurrent: true,
  };

  const lessonTypes = ['video', 'reading', 'video', 'pdf'];
  const mkModules = (titles) =>
    titles.map(([title, lessons], mi) => ({
      _id: id('m'),
      title,
      order: mi + 1,
      unlockAt: mi >= 4 ? daysAhead(7, '09:00') : null,
      lessons: lessons.map((lt, li) => ({
        _id: id('l'),
        title: `${mi + 1}.${li + 1} ${lt}`,
        type: lessonTypes[(mi + li) % lessonTypes.length],
        durationMin: 10 + ((mi * 7 + li * 5) % 30),
      })),
    }));

  const courseDefs = [
    {
      code: 'CS301', title: 'Operating Systems', credits: 4, department: 'CSE', instructor: mehta,
      description: 'Processes, threads, scheduling, synchronisation, memory management and file systems.',
      schedule: [[2, '09:00', '10:00', 'LH-204', 'Lecture'], [3, '12:00', '13:00', 'LH-204', 'Lecture'], [4, '09:00', '10:00', 'LH-204', 'Lecture']],
      modules: [['Introduction & processes', ['What is an OS', 'Process lifecycle', 'System calls', 'Process API lab']], ['CPU scheduling', ['FCFS & SJF', 'Round robin', 'Multilevel queues', 'Scheduling in Linux']], ['Synchronisation', ['Race conditions', 'Semaphores', 'Monitors', 'Classic problems']], ['Deadlocks', ['Conditions', 'Avoidance & Banker’s', 'Detection & recovery']], ['Memory management', ['Paging', 'Segmentation', 'Virtual memory', 'Page replacement']]],
    },
    {
      code: 'CS302', title: 'Database Management Systems', credits: 4, department: 'CSE', instructor: anita,
      description: 'Relational model, SQL, normalisation, indexing, transactions and concurrency control.',
      schedule: [[3, '10:00', '11:00', 'LH-210', 'Lecture'], [4, '11:00', '13:00', 'CL-2', 'Lab'], [5, '12:00', '13:00', 'LH-210', 'Lecture']],
      modules: [['Relational model', ['Keys & constraints', 'Relational algebra', 'ER modelling']], ['SQL', ['DDL & DML', 'Joins', 'Subqueries', 'Views & triggers']], ['Normalisation', ['Functional dependencies', '1NF to BCNF', 'Decomposition']], ['Indexing', ['B+ tree indexing', 'Hashing', 'Query plans']], ['Transactions', ['ACID', 'Serializability', 'Locking protocols']]],
    },
    {
      code: 'CS303', title: 'Full-Stack Web Development', credits: 4, department: 'CSE', instructor: anita,
      description: 'Modern web apps end to end: React, Node.js/Express, REST APIs, auth, testing and deployment.',
      schedule: [[1, '09:00', '10:00', 'LH-210', 'Lecture'], [2, '11:00', '13:00', 'CL-3', 'Lab'], [5, '16:00', '17:00', 'Online', 'Live Q&A']],
      modules: [['Getting started', ['Course overview', 'Tooling setup', 'Git workflow', 'HTTP basics', 'Dev environment', 'Hello Express']], ['Frontend foundations', ['Components', 'State & props', 'Effects', 'Routing', 'Forms', 'Data fetching']], ['Backend & REST APIs', ['Express routing', 'Middleware', 'Validation & error handling', 'Pagination & filtering', 'Testing APIs with Postman']], ['Auth & security', ['Sessions vs JWT', 'Google sign-in', 'RBAC', 'OWASP basics']], ['Deployment & CI/CD', ['Environments', 'CI pipelines', 'Docker basics', 'Monitoring']]],
    },
    {
      code: 'MA301', title: 'Probability & Statistics', credits: 3, department: 'Mathematics', instructor: nayak,
      description: 'Probability, random variables, distributions, estimation and hypothesis testing.',
      schedule: [[1, '11:00', '12:00', 'LH-108', 'Lecture'], [2, '14:00', '15:00', 'LH-108', 'Tutorial'], [5, '10:00', '11:00', 'LH-108', 'Lecture']],
      modules: [['Probability', ['Axioms', 'Conditional probability', 'Bayes’ theorem']], ['Random variables', ['Discrete', 'Continuous', 'Expectation']], ['Distributions', ['Binomial & Poisson', 'Normal', 'Sampling distributions']], ['Estimation', ['Point estimation', 'Confidence intervals']], ['Hypothesis testing', ['z and t tests', 'Chi-square', 'p-values']]],
    },
    {
      code: 'CS304', title: 'Computer Networks', credits: 3, department: 'CSE', instructor: kar,
      description: 'Layered architecture, IP addressing and subnetting, routing, TCP/UDP and application protocols.',
      schedule: [[1, '13:00', '14:00', 'LH-301', 'Lecture'], [2, '16:00', '17:00', 'LH-301', 'Lecture'], [4, '14:00', '15:00', 'LH-301', 'Lecture'], [6, '09:00', '11:00', 'CL-1', 'Lab']],
      modules: [['Foundations', ['Layered models', 'Physical layer', 'Data link basics']], ['Network layer', ['IPv4 addressing', 'Subnetting', 'Routing algorithms']], ['Transport layer', ['UDP', 'TCP', 'Congestion control']], ['Application layer', ['HTTP', 'DNS', 'Email']], ['Security', ['TLS', 'Firewalls']]],
    },
  ];

  const courses = [];
  const sections = [];
  courseDefs.forEach((c) => {
    const course = { _id: id('c'), code: c.code, title: c.title, credits: c.credits, department: c.department, description: c.description, status: 'published', modules: mkModules(c.modules), createdAt: istToIso(addDays(termStart, -30)) };
    courses.push(course);
    sections.push({
      _id: id('s'),
      course: course._id,
      term: term._id,
      name: 'A',
      instructors: [c.instructor._id],
      students: cse.map((u) => u._id),
      capacity: 60,
      schedule: c.schedule.map(([day, start, end, room, type]) => ({ day, start, end, room, type })),
    });
  });

  // Extra catalogue for the admin view (problems to fix are intentional).
  const extra = [
    { code: 'EC205', title: 'Signals & Systems', credits: 4, department: 'ECE', sections: [{ name: 'A', instructors: [sahoo._id], students: ece.slice(0, 20).map((u) => u._id), capacity: 18 }, { name: 'B', instructors: [], students: ece.slice(10, 22).map((u) => u._id), capacity: 40 }] },
    { code: 'DS110', title: 'Data Science Foundations', credits: 3, department: 'CSE', sections: [{ name: 'A', instructors: [anita._id], students: cse.slice(0, 30).map((u) => u._id), capacity: 60 }, { name: 'C', instructors: [], students: cse.slice(20, 40).map((u) => u._id), capacity: 60 }] },
    { code: 'HS201', title: 'Professional Ethics', credits: 2, department: 'Humanities', status: 'draft', sections: [] },
  ];
  extra.forEach((c) => {
    const course = { _id: id('c'), code: c.code, title: c.title, credits: c.credits, department: c.department, description: '', status: c.status ?? 'published', modules: [], createdAt: istToIso(addDays(termStart, -20)) };
    courses.push(course);
    c.sections.forEach((s) => sections.push({ _id: id('s'), course: course._id, term: term._id, schedule: [], ...s, catalogueOnly: true }));
  });

  /* ───────────── lesson progress (Digvijay + peers) ───────────── */
  const progress = [];
  const myCompleted = { CS301: 13, CS302: 14, CS303: 17, MA301: 11, CS304: 12 };
  courses.slice(0, 5).forEach((course) => {
    const lessons = course.modules.flatMap((m) => m.lessons);
    cse.forEach((u, idx) => {
      const n = u === me ? myCompleted[course.code] : Math.floor(lessons.length * (0.4 + rand() * 0.4));
      progress.push({ _id: id('p'), user: u._id, course: course._id, completedLessons: lessons.slice(0, n).map((l) => l._id), lastLesson: lessons[Math.min(n, lessons.length - 1)]._id, updatedAt: daysAgo(idx % 4) });
    });
  });

  /* ───────────── attendance sessions ───────────── */
  // Stored compactly: one document per class held, with the list of absentees.
  const attendance = [];
  const absenceRate = new Map();
  cse.forEach((u, i) => absenceRate.set(u._id, i === 0 ? 0.08 : 0.03 + ((i * 37) % 23) / 100));
  const lowCs303 = new Set(cse.slice(2, 8).map((u) => u._id)); // 6 students below 75% in CS303
  sections.filter((s) => !s.catalogueOnly).forEach((section) => {
    const course = courses.find((c) => c._id === section.course);
    for (let d = termStart; d < today; d = addDays(d, 1)) {
      const [y, m, dd] = d.split('-').map(Number);
      const wd = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
      section.schedule.filter((slot) => slot.day === wd).forEach((slot) => {
        const absent = section.students.filter((sid) => {
          let r = absenceRate.get(sid) ?? 0.1;
          if (sid === me._id && course.code === 'CS304') r = 0.3;
          if (course.code === 'CS303' && lowCs303.has(sid)) r = 0.3;
          return rand() < r;
        });
        attendance.push({ _id: id('a'), section: section._id, date: d, start: slot.start, end: slot.end, absent, excused: [], takenBy: section.instructors[0], takenAt: istToIso(d, slot.end) });
      });
    }
    // Today's slots are left unmarked so the instructor sees "Take attendance".
  });
  // Make Digvijay's CS304 land just under 75% (story from the design: "need 3 more").
  const cs304 = sections.find((s) => courses.find((c) => c._id === s.course).code === 'CS304');
  const cs304Sessions = attendance.filter((a) => a.section === cs304._id);
  const targetAbsent = Math.round(cs304Sessions.length * 0.27);
  const absentIdx = new Set(Array.from({ length: targetAbsent }, (_, k) => Math.floor((k * cs304Sessions.length) / targetAbsent)));
  cs304Sessions.forEach((a, i) => {
    a.absent = a.absent.filter((x) => x !== me._id);
    if (absentIdx.has(i)) a.absent.push(me._id);
  });

  /* ───────────── assessments, rubrics, submissions ───────────── */
  const rubric = (maxMarks, items) => {
    const total = items.reduce((n, [, w]) => n + w, 0);
    let used = 0;
    return items.map(([title, w, desc], i) => {
      const pts = i === items.length - 1 ? maxMarks - used : Math.round((w / total) * maxMarks);
      used += pts;
      return {
        _id: id('r'),
        title,
        description: desc ?? '',
        maxPoints: pts,
        levels: [
          { label: 'Excellent', min: Math.ceil(pts * 0.9), max: pts },
          { label: 'Good', min: Math.ceil(pts * 0.65), max: Math.ceil(pts * 0.9) - 1 },
          { label: 'Needs work', min: 0, max: Math.ceil(pts * 0.65) - 1 },
        ],
      };
    });
  };
  const GENERIC = [['Correctness', 5, 'Solution produces the right results'], ['Approach & reasoning', 3, 'Method is explained and justified'], ['Presentation', 2, 'Clear, well-organised submission']];
  const sectionOf = (code) => sections.find((s) => courses.find((c) => c._id === s.course)?.code === code && !s.catalogueOnly);

  const defs = [
    { code: 'CS301', title: 'Semaphore lab exercise', type: 'lab', maxMarks: 30, weight: 15, due: -18, phase: 'released', mine: { score: 24, late: 1 } },
    { code: 'CS301', title: 'Mid-term test', type: 'quiz', maxMarks: 20, weight: 25, due: -8, phase: 'released', mine: { score: 17 }, feedback: 'Q4 deadlock detection: right approach, wrong safe sequence.' },
    { code: 'CS301', title: 'Process scheduling report', type: 'assignment', maxMarks: 20, weight: 15, due: 2, dueTime: '17:00', phase: 'open', mine: null },
    { code: 'CS302', title: 'ER diagram for library system', type: 'assignment', maxMarks: 50, weight: 20, due: -15, phase: 'released', mine: { score: 41 } },
    { code: 'CS302', title: 'SQL query worksheet', type: 'assignment', maxMarks: 100, weight: 25, due: -4, phase: 'released', mine: { score: 92 }, feedback: 'Strong joins and subqueries. Add indexes for Q7 and explain the query plan next time.' },
    { code: 'CS302', title: 'SQL practical', type: 'lab', maxMarks: 50, weight: 15, due: 1, dueTime: '17:00', phase: 'open', earlySubmitters: 20, mine: null },
    { code: 'CS302', title: 'Quiz 2 · Normalisation', type: 'quiz', maxMarks: 10, weight: 10, opens: 6, due: 6, dueTime: '10:30', phase: 'scheduled' },
    { code: 'CS303', title: 'React component kata', type: 'assignment', maxMarks: 50, weight: 20, due: -20, phase: 'released', mine: { score: 44 } },
    { code: 'CS303', title: 'Express middleware lab', type: 'lab', maxMarks: 20, weight: 10, due: -3, phase: 'grading', gradedCount: 10, mine: { submitted: true } },
    {
      code: 'CS303', title: 'REST API mini project', type: 'project', maxMarks: 100, weight: 30, due: 5, phase: 'open', earlySubmitters: 12, mine: { draft: true },
      instructions: 'Build a REST API for a course-enrolment service using Node.js and Express. Implement CRUD for courses and enrolments, request validation, and role-based access for student and admin.\n\nSubmit a ZIP of your repository (without node_modules) and a link to your Postman collection. Include a README with setup steps and an .env.example.',
      rubricItems: [['API design & REST conventions', 30, 'Resources, verbs and status codes used correctly'], ['Validation & error handling', 20, 'Consistent error shape, 4xx vs 5xx'], ['Authentication & role-based access', 25, 'Protected routes and roles'], ['Documentation & setup', 15, 'README, env sample, Postman collection'], ['Code quality', 10, 'Structure, naming, no secrets committed']],
    },
    { code: 'MA301', title: 'Assignment 2 · Distributions', type: 'assignment', maxMarks: 20, weight: 20, due: -10, phase: 'released', mine: { score: 16 } },
    { code: 'MA301', title: 'Quiz 3 · Hypothesis testing', type: 'quiz', maxMarks: 10, weight: 10, opens: 6, due: 6, dueTime: '10:30', phase: 'scheduled' },
    { code: 'CS304', title: 'Subnetting worksheet', type: 'assignment', maxMarks: 20, weight: 15, due: -5, dueTime: '17:00', phase: 'released', mine: null },
    { code: 'CS304', title: 'Socket programming lab', type: 'lab', maxMarks: 30, weight: 15, due: 9, phase: 'open', mine: null },
  ];

  const assessments = [];
  const submissions = [];
  defs.forEach((d) => {
    const section = sectionOf(d.code);
    const course = courses.find((c) => c._id === section.course);
    const dueAt = istToIso(addDays(today, d.due), d.dueTime ?? '23:59');
    const opensAt = d.opens !== undefined ? istToIso(addDays(today, d.opens), d.dueTime ? d.dueTime.replace(/30$/, '00') : '10:00') : istToIso(addDays(today, d.due - 14), '09:00');
    const a = {
      _id: id('as'),
      title: d.title,
      type: d.type,
      course: course._id,
      sections: [section._id],
      instructions: d.instructions ?? `Complete the ${d.title.toLowerCase()} as discussed in class. Show your working and cite any references you use. Submissions must be your own work.`,
      attachments: [{ _id: id('f'), name: `${d.title.replace(/[^a-z0-9]+/gi, '_')}_brief.pdf`, sizeBytes: 180_000 + Math.floor(rand() * 200_000) }],
      maxMarks: d.maxMarks,
      weight: d.weight,
      opensAt,
      dueAt,
      latePolicy: { penaltyPerDay: 10, maxLateDays: 2 },
      maxAttempts: d.type === 'quiz' ? 1 : 2,
      rubric: rubric(d.maxMarks, d.rubricItems ?? GENERIC),
      status: d.phase === 'scheduled' ? 'scheduled' : 'published',
      gradesReleasedAt: d.phase === 'released' ? pastIso(addDays(today, Math.min(d.due + 3, 0)), '18:00') : null,
      createdBy: section.instructors[0],
      createdAt: istToIso(addDays(today, d.due - 16), '09:00'),
    };
    assessments.push(a);

    if (d.phase === 'scheduled') return;
    const past = d.due < 0;
    section.students.forEach((sid, idx) => {
      const isMe = sid === me._id;
      let submit;
      if (isMe) submit = Boolean(d.mine && (d.mine.score !== undefined || d.mine.submitted || d.mine.draft));
      else if (past) submit = rand() < 0.92;
      else submit = idx <= (d.earlySubmitters ?? 0);
      if (!submit) return;

      const draft = isMe && d.mine?.draft;
      const lateDays = past && !draft ? (isMe ? (d.mine?.late ?? 0) : rand() < 0.1 ? 1 : 0) : 0;
      const submittedAt = draft ? null : past ? pastIso(addDays(today, d.due + lateDays), lateDays ? '11:20' : '21:40') : daysAgo(Math.floor(rand() * 2), '19:15');
      const roll = users.find((u) => u._id === sid).rollNo;
      const sub = {
        _id: id('sb'),
        assessment: a._id,
        student: sid,
        attempt: 1,
        status: draft ? 'draft' : 'submitted',
        files: draft
          ? [{ _id: id('f'), name: 'rest-api-project.zip', sizeBytes: 4_404_019, mimeType: 'application/zip', uploadedAt: daysAgo(0, '10:41'), previewKey: 'express' }]
          : [{ _id: id('f'), name: `${roll}_${d.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.${d.type === 'project' || d.type === 'lab' ? 'zip' : 'pdf'}`, sizeBytes: 300_000 + Math.floor(rand() * 4_000_000), mimeType: d.type === 'project' || d.type === 'lab' ? 'application/zip' : 'application/pdf', uploadedAt: submittedAt, previewKey: d.code === 'CS303' ? 'express' : d.code === 'CS302' ? 'sql' : 'text' }],
        link: d.type === 'project' ? 'https://www.postman.com/collections/enrolment-api' : '',
        note: draft ? 'Used Zod for validation; see README section 3.' : '',
        integrityConfirmed: !draft,
        submittedAt,
        isLate: lateDays > 0,
        lateDays,
        grade: null,
        createdAt: submittedAt ?? daysAgo(1),
        updatedAt: draft ? daysAgo(0, '10:42') : submittedAt,
      };
      const shouldGrade = d.phase === 'released' || (d.phase === 'grading' && idx < (d.gradedCount ?? 0));
      if (shouldGrade) {
        const target = isMe && d.mine?.score !== undefined ? d.mine.score / d.maxMarks : 0.55 + rand() * 0.42;
        const scores = a.rubric.map((r) => ({ criterion: r._id, points: Math.min(r.maxPoints, Math.round(r.maxPoints * target)) }));
        let raw = scores.reduce((n, s) => n + s.points, 0);
        if (isMe && d.mine?.score !== undefined && raw !== d.mine.score) {
          scores[0].points = Math.max(0, Math.min(a.rubric[0].maxPoints, scores[0].points + (d.mine.score - raw)));
          raw = scores.reduce((n, s) => n + s.points, 0);
        }
        sub.grade = {
          scores,
          rawTotal: raw,
          latePenalty: 0,
          total: raw,
          feedback: isMe && d.feedback ? d.feedback : pick(['Good work overall.', 'Solid attempt — review the rubric comments.', 'Well structured. Watch edge cases.', 'Clear explanation, minor mistakes in the final part.']),
          gradedBy: section.instructors[0],
          gradedAt: pastIso(addDays(today, Math.min(d.due + 2, 0)), '16:00'),
        };
      }
      submissions.push(sub);
    });
  });

  /* ───────────── resources ───────────── */
  const resources = [];
  const resDefs = [
    ['CS303', 'Unit 3 · REST API design patterns', 'pdf', 2_400_000, 1], ['CS302', 'Lecture 22 · B+ tree indexing', 'video', 0, 2, 48], ['CS301', 'Deadlocks — handwritten notes', 'pdf', 6_100_000, 3],
    ['CS304', 'IETF RFC 9110 — HTTP semantics', 'link', 0, 5], ['MA301', 'Previous year paper · Mid-sem 2025', 'paper', 880_000, 7], ['CS303', 'Lab walkthrough · Express middleware', 'video', 0, 8, 22],
    ['MA301', 'Formula sheet · Distributions', 'pdf', 310_000, 11], ['CS302', 'Normalisation practice set', 'pdf', 540_000, 12], ['CS301', 'Previous year paper · End-sem 2025', 'paper', 1_200_000, 14],
    ['CS304', 'Subnetting cheat sheet', 'pdf', 220_000, 16], ['CS303', 'Starter repository · Enrolment API', 'link', 0, 16], ['CS301', 'Lecture 18 · Page replacement', 'video', 0, 18, 41],
    ['CS302', 'SQL style guide', 'pdf', 190_000, 20], ['CS304', 'Wireshark lab guide', 'pdf', 1_800_000, 22], ['MA301', 'Lecture 12 · Normal distribution', 'video', 0, 24, 37],
  ];
  resDefs.forEach(([code, title, type, size, ago, dur]) => {
    const section = sectionOf(code);
    resources.push({
      _id: id('rs'),
      title,
      type,
      course: section.course,
      section: section._id,
      sizeBytes: size,
      durationMin: dur ?? null,
      url: type === 'link' ? 'https://www.rfc-editor.org/rfc/rfc9110' : null,
      uploadedBy: section.instructors[0],
      createdAt: daysAgo(ago, '15:00'),
    });
  });
  me.bookmarks = [resources[0]._id, resources[2]._id, resources[6]._id];

  /* ───────────── notices ───────────── */
  const notices = [];
  const mkNotice = (n) => notices.push({ _id: id('n'), attachments: [], pinned: false, requiresAck: false, reads: [], acks: [], ...n });
  const cs303 = sectionOf('CS303');
  mkNotice({ title: 'Mid-semester exam timetable published', category: 'exam', author: admin._id, authorLabel: 'Controller of Examinations', audience: { type: 'role', role: 'student' }, pinned: true, requiresAck: true, createdAt: daysAgo(0, '08:30'), attachments: [{ _id: id('f'), name: 'Midsem_timetable_Sem5.pdf', sizeBytes: 180_000 }], body: `The mid-semester examinations for the odd semester will be held from ${fmtDay(addDays(today, 7))} to ${fmtDay(addDays(today, 14))}. Seating plans will be published 48 hours before each paper. Carry your college ID card to every exam.\n\nStudents with attendance below 75% in any course must meet their Head of Department before ${fmtDay(addDays(today, 4))}.` });
  mkNotice({ title: 'CS303 live Q&A moved to Friday, 16:00', category: 'course', author: anita._id, audience: { type: 'section', sections: [cs303._id] }, createdAt: daysAgo(1, '17:10'), body: 'This week’s live Q&A on the REST API project moves to Friday 16:00. The join link activates 10 minutes before the session and the recording will be posted within 24 hours.' });
  mkNotice({ title: 'Lab CL-2 closed tomorrow for maintenance', category: 'department', author: admin._id, authorLabel: 'Dept. of CSE', audience: { type: 'all' }, createdAt: daysAgo(1, '12:00'), body: 'Computer lab CL-2 will be closed tomorrow for network maintenance. CS302 lab will run in CL-4.' });
  mkNotice({ title: 'Guest lecture: Distributed databases at scale', category: 'event', author: admin._id, authorLabel: 'Dept. of CSE', audience: { type: 'all' }, createdAt: daysAgo(3, '10:00'), body: 'Join us for a guest lecture on distributed databases by an industry engineer. Optional; open to all students.' });
  mkNotice({ title: 'Library extended hours during exams', category: 'academic', author: admin._id, authorLabel: 'Central library', audience: { type: 'all' }, createdAt: daysAgo(5, '09:00'), body: 'The central library will stay open until 23:00 during the mid-semester examination period.', reads: [me._id] });
  mkNotice({ title: 'Revised syllabus for MA301 Unit 4', category: 'course', author: nayak._id, audience: { type: 'section', sections: [sectionOf('MA301')._id] }, createdAt: daysAgo(7, '11:30'), body: 'Unit 4 now covers interval estimation in more depth. The updated syllabus is attached.', reads: [me._id], attachments: [{ _id: id('f'), name: 'MA301_syllabus_v2.pdf', sizeBytes: 120_000 }] });
  // Most other students have read older notices.
  notices.forEach((n, i) => {
    cse.forEach((u, j) => {
      if (u !== me && (i > 0 || j % 3 === 0) && !n.reads.includes(u._id)) n.reads.push(u._id);
    });
    if (n.requiresAck) n.acks = cse.filter((_, j) => j % 3 === 0 && j > 0).map((u) => u._id);
  });

  /* ───────────── notifications ───────────── */
  const notifications = [];
  const notify = (user, title, body, link, ago, read = false) =>
    notifications.push({ _id: id('nt'), user: user._id, title, body, link, readAt: read ? daysAgo(ago) : null, createdAt: daysAgo(ago, '18:00') });
  notify(me, 'Grade released: SQL query worksheet', 'CS302 · 92 / 100', '/grades', 0);
  notify(me, 'Deadline in 2 days: Process scheduling report', 'CS301 · due 17:00', '/assignments', 0);
  notify(me, 'New notice: Mid-semester exam timetable', 'Acknowledgement required', '/notices', 0);
  notify(me, 'Attendance below 75% in CS304', 'Attend the next classes to stay eligible', '/timetable', 2, true);
  notify(anita, '12 new submissions: REST API mini project', 'CS303 · Section A', '/teach/grading', 0);
  notify(anita, 'Internal marks due in 17 days', 'Submit to the exam cell', '/teach/gradebook', 1, true);
  notify(admin, '1 instructor invitation pending', 'Dr. Arjun Rao hasn’t signed in yet', '/admin/users', 0);

  /* ───────────── calendar ───────────── */
  const calendar = [
    ['Question papers due to exam cell', 2, 2, 'deadline', 'All departments'],
    ['Mid-semester examinations', 7, 14, 'exam', 'All B.Tech semesters'],
    ['Internal marks submission deadline', 17, 17, 'deadline', 'Gradebooks lock after this date'],
    ['Attendance eligibility review', 18, 18, 'academic', 'Detention lists sent to HoDs'],
    ['End-semester examinations', 27, 41, 'exam', 'Theory papers'],
    ['Winter break', 42, 55, 'holiday', 'Campus closed'],
  ].map(([title, s, e, type, description]) => ({ _id: id('ev'), title, startsOn: addDays(today, s), endsOn: addDays(today, e), type, description, createdBy: admin._id }));

  /* ───────────── audit ───────────── */
  const audit = [];
  const log = (actor, action, summary, ago, time = '10:00') => audit.push({ _id: id('al'), actor: actor._id, action, summary, ip: '10.0.4.21', createdAt: daysAgo(ago, time) });
  log(admin, 'user.status', 'Suspended Arjun Das (2306004) — reason: disciplinary', 0, '09:12');
  log(anita, 'grade.release', 'Released grades: SQL query worksheet (CS302 · A)', 1, '18:02');
  log(admin, 'user.role', 'Changed role of Dr. Sunil Sahoo to Instructor', 1, '17:40');
  log(admin, 'user.invite', 'Invited 22 students to ECE semester 5', 2, '11:05');
  log(admin, 'settings.update', 'Enabled module: Campus services', 4, '15:20');
  log(mehta, 'grade.release', 'Released grades: Mid-term test (CS301 · A)', 5, '19:10');
  log(admin, 'section.update', 'Assigned Prof. Anita Sharma to DS110 · A', 6, '12:00');
  log(admin, 'auth.domain', 'Allowed sign-in domain: gmail.com', 9, '10:00');
  for (let i = 0; i < 18; i += 1) log(pick([anita, mehta, nayak, kar]), 'attendance.mark', `Marked attendance for ${pick(['CS301', 'CS302', 'CS303', 'MA301', 'CS304'])} · A`, 10 + i, '13:00');

  /* ───────────── campus services ───────────── */
  const fees = [];
  cse.forEach((u) => {
    fees.push({ _id: id('fe'), student: u._id, title: 'Exam fee · Odd semester 2026–27', amount: 2000, dueDate: addDays(today, 13), status: 'due', paidAt: null, receiptNo: null });
    fees.push({ _id: id('fe'), student: u._id, title: 'Tuition fee · Semester 5', amount: 175000, dueDate: addDays(termStart, 7), status: 'paid', paidAt: istToIso(addDays(termStart, 3), '12:00'), receiptNo: `RCPT-26-${u.rollNo}-01` });
    fees.push({ _id: id('fe'), student: u._id, title: 'Development fee · 2026–27', amount: 12500, dueDate: addDays(termStart, 7), status: 'paid', paidAt: istToIso(addDays(termStart, 3), '12:05'), receiptNo: `RCPT-26-${u.rollNo}-02` });
  });
  const requests = [
    { _id: id('rq'), student: me._id, type: 'bonafide', purpose: 'Internship application', copies: 1, status: 'ready', createdAt: daysAgo(9), updatedAt: daysAgo(6) },
    { _id: id('rq'), student: me._id, type: 'transcript', purpose: 'Higher studies application', copies: 2, status: 'in_review', createdAt: daysAgo(2), updatedAt: daysAgo(1) },
  ];

  const settings = {
    modules: { campusServices: true },
    auth: { allowedDomains: ['gmail.com'], autoActivateInvited: true, sessionTimeoutHours: 8 },
    academic: { attendanceMinPercent: 75, internalMax: 40, lateWindowDaysDefault: 2 },
    updatedAt: daysAgo(4, '15:20'),
    updatedBy: admin._id,
  };

  return {
    version: 1,
    seededAt: nowIso,
    term,
    users,
    courses,
    sections,
    progress,
    attendance,
    assessments,
    submissions,
    resources,
    notices,
    notifications,
    calendar,
    audit,
    fees,
    requests,
    settings,
  };
}

export const DEMO_ACCOUNT_EMAILS = [
  'digvijay.tripathy.demo@gmail.com',
  'anita.sharma.demo@gmail.com',
  'rakesh.mehta.demo@gmail.com',
  'ritu.mohanty.demo@gmail.com',
];

