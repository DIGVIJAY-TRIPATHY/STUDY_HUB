export const ROLES = Object.freeze({
  STUDENT: 'student',
  INSTRUCTOR: 'instructor',
  ADMIN: 'admin',
});

export const ROLE_LABEL = {
  student: 'Student',
  instructor: 'Instructor',
  admin: 'Admin',
};

export const USER_STATUS = Object.freeze({
  ACTIVE: 'active',
  INVITED: 'invited',
  SUSPENDED: 'suspended',
});

/** Institution-level academic rules. Server is the source of truth (GET /settings). */
export const ACADEMIC = Object.freeze({
  attendanceMinPercent: 75,
  internalMax: 40,
  endSemMax: 60,
  gradeScaleMax: 10,
  timezone: 'Asia/Kolkata',
});

export const UPLOAD = Object.freeze({
  maxSizeMb: 50,
  submissionTypes: ['zip', 'pdf', 'docx', 'pptx', 'png', 'jpg', 'jpeg', 'txt', 'ipynb'],
  resourceTypes: ['pdf', 'pptx', 'docx', 'zip', 'mp4', 'png', 'jpg'],
});

export const PAGE_SIZE = 20;

export const ASSESSMENT_TYPES = [
  { value: 'assignment', label: 'Assignment' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'lab', label: 'Lab' },
  { value: 'project', label: 'Project' },
];

export const NOTICE_CATEGORIES = [
  { value: 'academic', label: 'Academic' },
  { value: 'course', label: 'Course' },
  { value: 'exam', label: 'Exam' },
  { value: 'department', label: 'Department' },
  { value: 'event', label: 'Event' },
];

export const REQUEST_TYPES = [
  { value: 'bonafide', label: 'Bonafide certificate' },
  { value: 'transcript', label: 'Transcript' },
  { value: 'id_card', label: 'Duplicate ID card' },
  { value: 'noc', label: 'No-objection certificate' },
];
