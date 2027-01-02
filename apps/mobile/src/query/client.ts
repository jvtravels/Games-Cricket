import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/api/client';

// Server state lives in TanStack Query only. Retry transient failures, never auth/validation errors.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (n, err) => (err instanceof ApiError ? err.retryable && n < 2 : n < 2),
    },
  },
});
