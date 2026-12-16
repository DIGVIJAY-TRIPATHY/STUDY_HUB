import { ErrorState, SkeletonRows } from './Feedback';

/**
 * Renders loading / error / content for a TanStack Query result.
 *   <QueryState query={q}>{(data) => ...}</QueryState>
 */
export function QueryState({ query, children, loading, rows = 4 }) {
  if (query.isPending) return loading ?? <SkeletonRows rows={rows} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  return children(query.data);
}
