import { PATHS } from './paths';

/**
 * Navigation per role.
 *  - primary: academic core.
 *  - secondary: optional "Campus services" module, shown only when enabled in settings.
 *  - mobileTabs: keys shown in the bottom tab bar (max 4 + "More").
 *  - countKey: maps to a field of GET /dashboard/counts for the badge.
 */
export const NAVIGATION = {
  student: {
    primary: [
      { key: 'home', label: 'Home', icon: 'home', to: PATHS.student.home, end: true },
      { key: 'courses', label: 'Courses', icon: 'book', to: PATHS.student.courses },
      { key: 'timetable', label: 'Timetable & attendance', short: 'Schedule', icon: 'calendar', to: PATHS.student.timetable },
      { key: 'assignments', label: 'Assignments', short: 'Tasks', icon: 'clipboard', to: PATHS.student.assignments, countKey: 'assignmentsDue' },
      { key: 'grades', label: 'Grades', icon: 'chart', to: PATHS.student.grades },
      { key: 'resources', label: 'Resources', icon: 'folder', to: PATHS.student.resources },
      { key: 'notices', label: 'Notices', icon: 'megaphone', to: PATHS.student.notices, countKey: 'unreadNotices' },
    ],
    secondary: {
      module: 'campusServices',
      title: 'Campus services',
      items: [
        { key: 'fees', label: 'Fees & payments', icon: 'card', to: PATHS.student.fees },
        { key: 'requests', label: 'Certificates & requests', icon: 'file', to: PATHS.student.requests },
      ],
    },
    mobileTabs: ['home', 'courses', 'timetable', 'assignments'],
  },
  instructor: {
    primary: [
      { key: 'home', label: 'Home', icon: 'home', to: PATHS.instructor.home, end: true },
      { key: 'attendance', label: 'Attendance', icon: 'calendar', to: PATHS.instructor.attendance },
      { key: 'assessments', label: 'Assessments', icon: 'clipboard', to: PATHS.instructor.assessments },
      { key: 'grading', label: 'Grading queue', short: 'Grade', icon: 'check', to: PATHS.instructor.grading, countKey: 'toGrade' },
      { key: 'gradebook', label: 'Gradebook', icon: 'grid', to: PATHS.instructor.gradebook },
      { key: 'students', label: 'Students', icon: 'users', to: PATHS.instructor.students },
      { key: 'resources', label: 'Resources', icon: 'folder', to: PATHS.instructor.resources },
      { key: 'announcements', label: 'Announcements', icon: 'megaphone', to: PATHS.instructor.announcements },
    ],
    secondary: null,
    mobileTabs: ['home', 'attendance', 'grading', 'students'],
  },
  admin: {
    primary: [
      { key: 'home', label: 'Overview', icon: 'home', to: PATHS.admin.home, end: true },
      { key: 'users', label: 'Users & roles', short: 'Users', icon: 'users', to: PATHS.admin.users, countKey: 'pendingInvites' },
      { key: 'courses', label: 'Courses & sections', short: 'Courses', icon: 'book', to: PATHS.admin.courses },
      { key: 'calendar', label: 'Academic calendar', short: 'Calendar', icon: 'calendar', to: PATHS.admin.calendar },
      { key: 'reports', label: 'Reports', icon: 'chart', to: PATHS.admin.reports },
      { key: 'announcements', label: 'Announcements', icon: 'megaphone', to: PATHS.admin.announcements },
      { key: 'audit', label: 'Audit log', icon: 'activity', to: PATHS.admin.audit },
      { key: 'settings', label: 'Settings', icon: 'gear', to: PATHS.admin.settings },
    ],
    secondary: null,
    mobileTabs: ['home', 'users', 'courses', 'reports'],
  },
};
