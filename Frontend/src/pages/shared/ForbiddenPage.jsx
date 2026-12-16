import { ButtonLink, EmptyState } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { homeForRole } from '@/config/paths';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function ForbiddenPage() {
  const { user } = useAuth();
  useDocumentTitle('No access');
  return (
    <EmptyState
      icon="lock"
      title="You don’t have access to this page"
      description="This area is for a different role. If you think this is wrong, contact your administrator."
      action={<ButtonLink to={homeForRole(user?.role)} variant="primary">Go to my home</ButtonLink>}
    />
  );
}
