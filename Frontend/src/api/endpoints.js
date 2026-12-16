import { api } from '@/lib/http';

/**
 * Typed-ish wrappers around every backend endpoint, grouped by domain.
 * Components never call axios directly; they use the hooks in src/queries.
 * The full request/response contract is documented in README.md → "Backend API".
 */
const enc = encodeURIComponent;

export const authApi = {
  google: (credential) => api.post('/auth/google', { credential }),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};

export const appApi = {
  config: () => api.get('/app/config'),
  counts: () => api.get('/app/counts'),
  search: (q) => api.get('/search', { q }),
};

export const dashboardApi = {
  student: () => api.get('/dashboard/student'),
  instructor: () => api.get('/dashboard/instructor'),
  admin: () => api.get('/dashboard/admin'),
};

export const coursesApi = {
  list: () => api.get('/courses'),
  detail: (courseId) => api.get(`/courses/${enc(courseId)}`),
  setLessonProgress: (courseId, lessonId, completed) =>
    api.patch(`/courses/${enc(courseId)}/lessons/${enc(lessonId)}/progress`, { completed }),
  create: (body) => api.post('/courses', body),
};

export const timetableApi = {
  week: (weekStart) => api.get('/timetable', { weekStart }),
};

export const attendanceApi = {
  mine: () => api.get('/attendance/me'),
  roll: (sectionId, date, start) => api.get(`/attendance/sections/${enc(sectionId)}/roll`, { date, start }),
  mark: (sectionId, body) => api.post(`/attendance/sections/${enc(sectionId)}/sessions`, body),
};

export const assessmentsApi = {
  list: (params) => api.get('/assessments', params),
  counts: () => api.get('/assessments/counts'),
  detail: (id) => api.get(`/assessments/${enc(id)}`),
  teaching: (params) => api.get('/assessments/teaching', params),
  create: (body) => api.post('/assessments', body),
  publish: (id) => api.post(`/assessments/${enc(id)}/publish`),
  remove: (id) => api.delete(`/assessments/${enc(id)}`),
};

export const submissionsApi = {
  mine: (assessmentId) => api.get(`/submissions/assessment/${enc(assessmentId)}/me`),
  saveDraft: (assessmentId, body) => api.patch(`/submissions/assessment/${enc(assessmentId)}/me`, body),
  uploadFiles: (assessmentId, files, onProgress) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    return api.upload(`/submissions/assessment/${enc(assessmentId)}/me/files`, fd, onProgress);
  },
  removeFile: (assessmentId, fileId) => api.delete(`/submissions/assessment/${enc(assessmentId)}/me/files/${enc(fileId)}`),
  submit: (assessmentId) => api.post(`/submissions/assessment/${enc(assessmentId)}/me/submit`, { integrityConfirmed: true }),
};

export const gradesApi = {
  mine: () => api.get('/grades/me'),
};

export const resourcesApi = {
  list: (params) => api.get('/resources', params),
  bookmark: (id) => api.put(`/resources/${enc(id)}/bookmark`),
  unbookmark: (id) => api.delete(`/resources/${enc(id)}/bookmark`),
  download: (id) => api.get(`/resources/${enc(id)}/download`),
  create: (formData, onProgress) => api.upload('/resources', formData, onProgress),
  remove: (id) => api.delete(`/resources/${enc(id)}`),
};

export const noticesApi = {
  list: (params) => api.get('/notices', params),
  detail: (id) => api.get(`/notices/${enc(id)}`),
  acknowledge: (id) => api.post(`/notices/${enc(id)}/acknowledge`),
  readAll: () => api.post('/notices/read-all'),
  authored: () => api.get('/notices/authored'),
  create: (body) => api.post('/notices', body),
  remove: (id) => api.delete(`/notices/${enc(id)}`),
};

export const notificationsApi = {
  list: () => api.get('/notifications', { limit: 20 }),
  readAll: () => api.patch('/notifications/read-all'),
};

export const usersApi = {
  updateMe: (body) => api.patch('/users/me', body),
  list: (params) => api.get('/users', params),
  counts: () => api.get('/users/counts'),
  invite: (users) => api.post('/users/invite', { users }),
  update: (id, body) => api.patch(`/users/${enc(id)}`, body),
  setStatus: (ids, status, reason) => api.post('/users/bulk-status', { ids, status, reason }),
};

export const sectionsApi = {
  mine: () => api.get('/sections/mine'),
  list: (params) => api.get('/sections', params),
  update: (id, body) => api.patch(`/sections/${enc(id)}`, body),
};

export const gradingApi = {
  queue: () => api.get('/grading/queue'),
  submissions: (assessmentId) => api.get(`/grading/assessments/${enc(assessmentId)}/submissions`),
  submission: (submissionId) => api.get(`/grading/submissions/${enc(submissionId)}`),
  grade: (submissionId, body) => api.put(`/grading/submissions/${enc(submissionId)}/grade`, body),
};

export const gradebookApi = {
  section: (sectionId) => api.get(`/gradebook/${enc(sectionId)}`),
  release: (sectionId, assessmentId) => api.post(`/gradebook/${enc(sectionId)}/release`, { assessmentId }),
};

export const studentsApi = {
  list: (params) => api.get('/students', params),
};

export const calendarApi = {
  list: (params) => api.get('/calendar', params),
  create: (body) => api.post('/calendar', body),
  remove: (id) => api.delete(`/calendar/${enc(id)}`),
};

export const reportsApi = {
  overview: (params) => api.get('/reports/overview', params),
};

export const auditApi = {
  list: (params) => api.get('/audit-logs', params),
};

export const settingsApi = {
  get: () => api.get('/settings'),
  update: (body) => api.patch('/settings', body),
};

export const feesApi = {
  mine: () => api.get('/fees/me'),
  checkout: (feeId) => api.post(`/fees/${enc(feeId)}/checkout`),
  receipt: (feeId) => api.get(`/fees/${enc(feeId)}/receipt`),
};

export const requestsApi = {
  mine: () => api.get('/requests/me'),
  create: (body) => api.post('/requests', body),
};
