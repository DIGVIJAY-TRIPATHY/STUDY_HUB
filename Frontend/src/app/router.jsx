import { lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { PATHS } from '@/config/paths';
import { AppShell } from '@/components/layout/AppShell';
import { RootLayout } from './RootLayout';
import { RouteError } from './RouteError';
import { RedirectIfAuthenticated, RequireAuth, RequireModule, RequireRole } from './guards';

const page = (loader) => {
  const Component = lazy(loader);
  return <Component />;
};

const S = PATHS.student;
const I = PATHS.instructor;
const A = PATHS.admin;

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      {
        element: <RedirectIfAuthenticated />,
        children: [{ path: PATHS.signIn, element: page(() => import('@/pages/auth/SignInPage')) }],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: PATHS.profile, element: page(() => import('@/pages/shared/ProfilePage')) },
              {
                element: <RequireRole roles={['student']} />,
                children: [
                  { path: S.home, element: page(() => import('@/pages/student/StudentHomePage')) },
                  { path: S.courses, element: page(() => import('@/pages/student/CoursesPage')) },
                  { path: S.course, element: page(() => import('@/pages/student/CourseOverviewPage')) },
                  { path: S.timetable, element: page(() => import('@/pages/student/TimetablePage')) },
                  { path: S.assignments, element: page(() => import('@/pages/student/AssignmentsPage')) },
                  { path: S.assignment, element: page(() => import('@/pages/student/AssignmentDetailsPage')) },
                  { path: S.grades, element: page(() => import('@/pages/student/GradesPage')) },
                  { path: S.resources, element: page(() => import('@/pages/student/ResourcesPage')) },
                  { path: S.notices, element: page(() => import('@/pages/shared/NoticesPage')) },
                  {
                    element: <RequireModule module="campusServices" />,
                    children: [
                      { path: S.fees, element: page(() => import('@/pages/student/FeesPage')) },
                      { path: S.requests, element: page(() => import('@/pages/student/RequestsPage')) },
                    ],
                  },
                ],
              },
              {
                element: <RequireRole roles={['instructor']} />,
                children: [
                  { path: I.home, element: page(() => import('@/pages/instructor/InstructorHomePage')) },
                  { path: I.attendance, element: page(() => import('@/pages/instructor/AttendancePage')) },
                  { path: I.assessments, element: page(() => import('@/pages/instructor/AssessmentsPage')) },
                  { path: I.assessmentNew, element: page(() => import('@/pages/instructor/AssessmentEditorPage')) },
                  { path: I.grading, element: page(() => import('@/pages/instructor/GradingQueuePage')) },
                  { path: I.gradingWorkspace, element: page(() => import('@/pages/instructor/GradingWorkspacePage')) },
                  { path: I.gradebook, element: page(() => import('@/pages/instructor/GradebookPage')) },
                  { path: I.students, element: page(() => import('@/pages/instructor/StudentsPage')) },
                  { path: I.resources, element: page(() => import('@/pages/instructor/ManageResourcesPage')) },
                  { path: I.announcements, element: page(() => import('@/pages/shared/AnnouncementsPage')) },
                ],
              },
              {
                element: <RequireRole roles={['admin']} />,
                children: [
                  { path: A.home, element: page(() => import('@/pages/admin/AdminOverviewPage')) },
                  { path: A.users, element: page(() => import('@/pages/admin/UsersPage')) },
                  { path: A.courses, element: page(() => import('@/pages/admin/CoursesSectionsPage')) },
                  { path: A.calendar, element: page(() => import('@/pages/admin/CalendarPage')) },
                  { path: A.reports, element: page(() => import('@/pages/admin/ReportsPage')) },
                  { path: A.announcements, element: page(() => import('@/pages/shared/AnnouncementsPage')) },
                  { path: A.audit, element: page(() => import('@/pages/admin/AuditLogPage')) },
                  { path: A.settings, element: page(() => import('@/pages/admin/SettingsPage')) },
                ],
              },
              { path: '*', element: page(() => import('@/pages/shared/NotFoundPage')) },
            ],
          },
        ],
      },
    ],
  },
]);
