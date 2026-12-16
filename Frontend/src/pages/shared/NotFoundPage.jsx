import { ButtonLink, EmptyState } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { homeForRole } from '@/config/paths';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function NotFoundPage() {
  const { user } = useAuth();
  useDocumentTitle('Page not found');
  return (
    <EmptyState
      icon="search"
      title="Page not found"
      description="The link may be broken or the page may have moved."
      action={<ButtonLink to={homeForRole(user?.role)} variant="primary">Go to my home</ButtonLink>}
    />
  );
}
