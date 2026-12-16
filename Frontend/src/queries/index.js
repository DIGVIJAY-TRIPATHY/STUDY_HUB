import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  appApi, assessmentsApi, attendanceApi, auditApi, calendarApi, coursesApi, dashboardApi, feesApi,
  gradebookApi, gradesApi, gradingApi, noticesApi, notificationsApi, reportsApi, requestsApi,
  resourcesApi, sectionsApi, settingsApi, studentsApi, submissionsApi, timetableApi, usersApi,
} from '@/api/endpoints';
import { qk } from './keys';

/* ───────────── app ───────────── */
export const useAppConfig = () => useQuery({ queryKey: qk.appConfig, queryFn: appApi.config, staleTime: 5 * 60_000 });
export const useCounts = () => useQuery({ queryKey: qk.counts, queryFn: appApi.counts, refetchInterval: 60_000 });
export const useSearch = (q) =>
  useQuery({ queryKey: qk.search(q), queryFn: () => appApi.search(q), enabled: q.trim().length >= 2, placeholderData: keepPreviousData });

/* ───────────── dashboards ───────────── */
export const useDashboard = (role) =>
  useQuery({ queryKey: qk.dashboard(role), queryFn: dashboardApi[role] });

/* ───────────── courses ───────────── */
export const useCourses = () => useQuery({ queryKey: qk.courses.list, queryFn: coursesApi.list });
export const useCourse = (id) => useQuery({ queryKey: qk.courses.detail(id), queryFn: () => coursesApi.detail(id), enabled: Boolean(id) });
export function useLessonProgress(courseId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lessonId, completed }) => coursesApi.setLessonProgress(courseId, lessonId, completed),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.courses.all }),
  });
}
export function useCreateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: coursesApi.create,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sections.all }),
  });
}

/* ───────────── timetable & attendance ───────────── */
export const useTimetable = (weekStart) =>
  useQuery({ queryKey: qk.timetable(weekStart), queryFn: () => timetableApi.week(weekStart), placeholderData: keepPreviousData });
export const useMyAttendance = () => useQuery({ queryKey: qk.attendance.mine, queryFn: attendanceApi.mine });
export const useRoll = (sectionId, date, start) =>
  useQuery({
    queryKey: qk.attendance.roll(sectionId, date, start),
    queryFn: () => attendanceApi.roll(sectionId, date, start),
    enabled: Boolean(sectionId && date && start),
  });
export function useMarkAttendance(sectionId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => attendanceApi.mark(sectionId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.attendance.all });
      qc.invalidateQueries({ queryKey: qk.dashboard('instructor') });
      qc.invalidateQueries({ queryKey: ['students'] });
    },
  });
}

/* ───────────── assessments & submissions (student) ───────────── */
export const useAssessments = (params) =>
  useQuery({ queryKey: qk.assessments.list(params), queryFn: () => assessmentsApi.list(params), placeholderData: keepPreviousData });
export const useAssessmentCounts = () => useQuery({ queryKey: qk.assessments.counts, queryFn: assessmentsApi.counts });
export const useAssessment = (id) =>
  useQuery({ queryKey: qk.assessments.detail(id), queryFn: () => assessmentsApi.detail(id), enabled: Boolean(id) });
export const useMySubmission = (assessmentId) =>
  useQuery({ queryKey: qk.submission(assessmentId), queryFn: () => submissionsApi.mine(assessmentId), enabled: Boolean(assessmentId) });

function useSubmissionMutation(assessmentId, fn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (submission) => {
      qc.setQueryData(qk.submission(assessmentId), submission);
      qc.invalidateQueries({ queryKey: qk.assessments.all });
      qc.invalidateQueries({ queryKey: qk.counts });
      qc.invalidateQueries({ queryKey: qk.dashboard('student') });
    },
  });
}
export const useSaveDraft = (assessmentId) => useSubmissionMutation(assessmentId, (body) => submissionsApi.saveDraft(assessmentId, body));
export const useUploadSubmissionFiles = (assessmentId) =>
  useSubmissionMutation(assessmentId, ({ files, onProgress }) => submissionsApi.uploadFiles(assessmentId, files, onProgress));
export const useRemoveSubmissionFile = (assessmentId) =>
  useSubmissionMutation(assessmentId, (fileId) => submissionsApi.removeFile(assessmentId, fileId));
export const useSubmit = (assessmentId) => useSubmissionMutation(assessmentId, () => submissionsApi.submit(assessmentId));

export const useMyGrades = () => useQuery({ queryKey: qk.grades, queryFn: gradesApi.mine });

/* ───────────── resources ───────────── */
export const useResources = (params) =>
  useQuery({ queryKey: qk.resources.list(params), queryFn: () => resourcesApi.list(params), placeholderData: keepPreviousData });
export function useToggleBookmark() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, saved }) => (saved ? resourcesApi.unbookmark(id) : resourcesApi.bookmark(id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.resources.all }),
  });
}
export function useUploadResource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ formData, onProgress }) => resourcesApi.create(formData, onProgress),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.resources.all }),
  });
}
export function useDeleteResource() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: resourcesApi.remove, onSuccess: () => qc.invalidateQueries({ queryKey: qk.resources.all }) });
}

/* ───────────── notices & notifications ───────────── */
export const useNotices = (params) =>
  useQuery({ queryKey: qk.notices.list(params), queryFn: () => noticesApi.list(params), placeholderData: keepPreviousData });
export function useNotice(id) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.notices.detail(id),
    queryFn: async () => {
      const notice = await noticesApi.detail(id);
      // Opening a notice marks it read on the server; refresh list + badge counts.
      qc.invalidateQueries({ queryKey: ['notices', 'list'] });
      qc.invalidateQueries({ queryKey: qk.counts });
      return notice;
    },
    enabled: Boolean(id),
  });
}
export function useAcknowledgeNotice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: noticesApi.acknowledge,
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: qk.notices.detail(id) });
      qc.invalidateQueries({ queryKey: ['notices', 'list'] });
    },
  });
}
export function useReadAllNotices() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: noticesApi.readAll,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.notices.all });
      qc.invalidateQueries({ queryKey: qk.counts });
    },
  });
}
export const useAuthoredNotices = () => useQuery({ queryKey: qk.notices.authored, queryFn: noticesApi.authored });
export function useCreateNotice() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: noticesApi.create, onSuccess: () => qc.invalidateQueries({ queryKey: qk.notices.all }) });
}
export function useDeleteNotice() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: noticesApi.remove, onSuccess: () => qc.invalidateQueries({ queryKey: qk.notices.all }) });
}
export const useNotifications = () =>
  useQuery({ queryKey: qk.notifications, queryFn: notificationsApi.list, refetchInterval: 60_000 });
export function useReadAllNotifications() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: notificationsApi.readAll, onSuccess: () => qc.invalidateQueries({ queryKey: qk.notifications }) });
}

/* ───────────── profile ───────────── */
export function useUpdateMe() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: usersApi.updateMe, onSuccess: (user) => qc.setQueryData(qk.me, user) });
}

/* ───────────── instructor ───────────── */
export const useMySections = (options = {}) => useQuery({ queryKey: qk.sections.mine, queryFn: sectionsApi.mine, staleTime: 5 * 60_000, ...options });
export const useTeachingAssessments = (params) =>
  useQuery({ queryKey: qk.assessments.teaching(params), queryFn: () => assessmentsApi.teaching(params) });
export function useCreateAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: assessmentsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.assessments.all });
      qc.invalidateQueries({ queryKey: qk.grading.all });
    },
  });
}
export function usePublishAssessment() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: assessmentsApi.publish, onSuccess: () => qc.invalidateQueries({ queryKey: qk.assessments.all }) });
}
export function useDeleteAssessment() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: assessmentsApi.remove, onSuccess: () => qc.invalidateQueries({ queryKey: qk.assessments.all }) });
}
export const useGradingQueue = () => useQuery({ queryKey: qk.grading.queue, queryFn: gradingApi.queue });
export const useGradingSubmissions = (assessmentId) =>
  useQuery({ queryKey: qk.grading.submissions(assessmentId), queryFn: () => gradingApi.submissions(assessmentId), enabled: Boolean(assessmentId) });
export const useGradingSubmission = (submissionId) =>
  useQuery({ queryKey: qk.grading.submission(submissionId), queryFn: () => gradingApi.submission(submissionId), enabled: Boolean(submissionId) });
export function useGradeSubmission(assessmentId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ submissionId, ...body }) => gradingApi.grade(submissionId, body),
    onSuccess: (_d, { submissionId }) => {
      qc.invalidateQueries({ queryKey: qk.grading.submission(submissionId) });
      qc.invalidateQueries({ queryKey: qk.grading.submissions(assessmentId) });
      qc.invalidateQueries({ queryKey: qk.grading.queue });
      qc.invalidateQueries({ queryKey: ['gradebook'] });
      qc.invalidateQueries({ queryKey: qk.counts });
    },
  });
}
export const useGradebook = (sectionId) =>
  useQuery({ queryKey: qk.gradebook(sectionId), queryFn: () => gradebookApi.section(sectionId), enabled: Boolean(sectionId) });
export function useReleaseGrades(sectionId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assessmentId) => gradebookApi.release(sectionId, assessmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.gradebook(sectionId) });
      qc.invalidateQueries({ queryKey: qk.assessments.all });
      qc.invalidateQueries({ queryKey: qk.grading.all });
    },
  });
}
export const useStudents = (params) =>
  useQuery({ queryKey: qk.students(params), queryFn: () => studentsApi.list(params), enabled: Boolean(params.sectionId), placeholderData: keepPreviousData });

/* ───────────── admin ───────────── */
export const useUsers = (params) =>
  useQuery({ queryKey: qk.users.list(params), queryFn: () => usersApi.list(params), placeholderData: keepPreviousData });
export const useUserCounts = () => useQuery({ queryKey: qk.users.counts, queryFn: usersApi.counts });
function useUsersMutation(fn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.users.all });
      qc.invalidateQueries({ queryKey: qk.counts });
      qc.invalidateQueries({ queryKey: qk.dashboard('admin') });
    },
  });
}
export const useInviteUsers = () => useUsersMutation(usersApi.invite);
export const useUpdateUser = () => useUsersMutation(({ id, ...body }) => usersApi.update(id, body));
export const useSetUserStatus = () => useUsersMutation(({ ids, status, reason }) => usersApi.setStatus(ids, status, reason));

export const useSections = (params) =>
  useQuery({ queryKey: qk.sections.list(params), queryFn: () => sectionsApi.list(params), placeholderData: keepPreviousData });
export function useUpdateSection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) => sectionsApi.update(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.sections.all });
      qc.invalidateQueries({ queryKey: qk.dashboard('admin') });
    },
  });
}
export const useCalendar = (params) => useQuery({ queryKey: qk.calendar(params), queryFn: () => calendarApi.list(params) });
export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: calendarApi.create, onSuccess: () => qc.invalidateQueries({ queryKey: ['calendar'] }) });
}
export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: calendarApi.remove, onSuccess: () => qc.invalidateQueries({ queryKey: ['calendar'] }) });
}
export const useReports = (params) =>
  useQuery({ queryKey: qk.reports(params), queryFn: () => reportsApi.overview(params), placeholderData: keepPreviousData });
export const useAuditLog = (params) =>
  useQuery({ queryKey: qk.audit(params), queryFn: () => auditApi.list(params), placeholderData: keepPreviousData });
export const useSettings = () => useQuery({ queryKey: qk.settings, queryFn: settingsApi.get });
export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: settingsApi.update,
    onSuccess: (data) => {
      qc.setQueryData(qk.settings, data);
      qc.invalidateQueries({ queryKey: qk.appConfig });
    },
  });
}

/* ───────────── campus services ───────────── */
export const useMyFees = () => useQuery({ queryKey: qk.fees, queryFn: feesApi.mine });
export function useCheckoutFee() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: feesApi.checkout, onSuccess: () => qc.invalidateQueries({ queryKey: qk.fees }) });
}
export const useMyRequests = () => useQuery({ queryKey: qk.requests, queryFn: requestsApi.mine });
export function useCreateRequest() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: requestsApi.create, onSuccess: () => qc.invalidateQueries({ queryKey: qk.requests }) });
}
