/** Every URL in one place. Use toPath() to fill params; never hard-code URLs in components. */
export const PATHS = {
  signIn: '/sign-in',
  forbidden: '/403',
  profile: '/profile',

  student: {
    home: '/',
    courses: '/courses',
    course: '/courses/:courseId',
    timetable: '/timetable',
    assignments: '/assignments',
    assignment: '/assignments/:assessmentId',
    grades: '/grades',
    resources: '/resources',
    notices: '/notices',
    fees: '/services/fees',
    requests: '/services/requests',
  },
  instructor: {
    home: '/teach',
    attendance: '/teach/attendance',
    assessments: '/teach/assessments',
    assessmentNew: '/teach/assessments/new',
    grading: '/teach/grading',
    gradingWorkspace: '/teach/grading/:assessmentId',
    gradebook: '/teach/gradebook',
    students: '/teach/students',
    resources: '/teach/resources',
    announcements: '/teach/announcements',
  },
  admin: {
    home: '/admin',
    users: '/admin/users',
    courses: '/admin/courses',
    calendar: '/admin/calendar',
    reports: '/admin/reports',
    announcements: '/admin/announcements',
    audit: '/admin/audit-log',
    settings: '/admin/settings',
  },
};

export function toPath(pattern, params = {}) {
  return pattern.replace(/:(\w+)/g, (_, key) => {
    if (params[key] === undefined) throw new Error(`toPath: missing param "${key}" for ${pattern}`);
    return encodeURIComponent(params[key]);
  });
}

export function homeForRole(role) {
  if (role === 'admin') return PATHS.admin.home;
  if (role === 'instructor') return PATHS.instructor.home;
  return PATHS.student.home;
}
