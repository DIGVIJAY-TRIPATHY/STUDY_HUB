import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      // Retry only transient failures (network / 5xx), never 4xx.
      retry: (count, error) => (error?.status === 0 || error?.status >= 500) && count < 2,
    },
    mutations: { retry: false },
  },
});
