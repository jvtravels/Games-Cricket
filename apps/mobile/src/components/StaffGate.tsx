import { ReactNode } from 'react';

import { AppScreen, Note } from '@/components/ui/kit';

// Frontend stand-in only: staff screens render in development builds and are never linked from the app.
// Real access is enforced by the backend (staff role + MFA); this gate is not a security control.
export default function StaffGate({ children }: { children: ReactNode }) {
  if (__DEV__) return <>{children}</>;
  return (
    <AppScreen title="Not found">
      <Note kind="locked" title="This page is not available" />
    </AppScreen>
  );
}
