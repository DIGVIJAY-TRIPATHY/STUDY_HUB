/** Sample file contents shown in the grading workspace preview (demo only). */
export const PREVIEWS = {
  express: {
    filename: 'src/routes/enrolment.routes.js',
    language: 'javascript',
    content: `import { Router } from 'express';
import { verifyJWT, authorizeRoles } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { enrolSchema } from '../validators/enrolment.validator.js';
import { enrol, listEnrolments } from '../controllers/enrolment.controller.js';

const router = Router();

router
  .route('/')
  .post(verifyJWT, authorizeRoles('student'), validate(enrolSchema), enrol)
  .get(verifyJWT, authorizeRoles('admin'), listEnrolments);

export default router;

// controllers/enrolment.controller.js
export const enrol = asyncHandler(async (req, res) => {
  const seat = await Course.reserveSeat(req.body.courseId);
  if (!seat) throw new ApiError(409, 'Course is full');
  const enrolment = await Enrolment.create({ student: req.user._id, course: req.body.courseId });
  return res.status(201).json(new ApiResponse(201, enrolment, 'Enrolled successfully'));
});`,
  },
  sql: {
    filename: 'queries.sql',
    language: 'sql',
    content: `-- Q3: members with more than 3 overdue loans
SELECT m.member_id, m.name, COUNT(*) AS overdue
FROM loans l
JOIN members m ON m.member_id = l.member_id
WHERE l.returned_at IS NULL AND l.due_on < CURRENT_DATE
GROUP BY m.member_id, m.name
HAVING COUNT(*) > 3
ORDER BY overdue DESC;

-- Q7: most borrowed titles per genre
SELECT genre, title, borrow_count
FROM (
  SELECT b.genre, b.title, COUNT(*) AS borrow_count,
         RANK() OVER (PARTITION BY b.genre ORDER BY COUNT(*) DESC) AS rnk
  FROM loans l JOIN books b ON b.book_id = l.book_id
  GROUP BY b.genre, b.title
) t
WHERE rnk = 1;`,
  },
  text: {
    filename: 'submission.pdf (text preview)',
    language: 'text',
    content: `Answer 1
The round-robin scheduler with a 4 ms quantum gives an average waiting time of 7.5 ms
for the given workload, compared with 9.25 ms for FCFS.

Answer 2
Starvation cannot occur under round robin because every process receives the CPU
within (n − 1) × q time units.

Answer 3
See the attached Gantt chart and table of turnaround times.`,
  },
};
