import { Badge } from '@/components/ui';
import { assessmentStatusBadge } from '@/lib/academic';

export function AssessmentStatus({ item }) {
  const b = assessmentStatusBadge(item);
  return <Badge tone={b.tone}>{b.label}</Badge>;
}

export const TYPE_ICON = { assignment: 'clipboard', quiz: 'file', lab: 'code', project: 'code' };
export const TYPE_LABEL = { assignment: 'Assignment', quiz: 'Quiz', lab: 'Lab', project: 'Project' };
