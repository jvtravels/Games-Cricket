import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/query/client';

// Lets canvas storyboards render screens that use TanStack Query hooks. Imported from app code so it resolves the same module copy as the hooks.
export function QueryProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
