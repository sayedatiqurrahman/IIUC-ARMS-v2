'use client';

import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import AppShell from '@/components/app-shell';

// Public certificate forms (/forms/c/*) render WITHOUT the application shell
// (no header/sidebar/nav chrome — form UI only). All other routes get the
// normal server-rendered shell for fast first paint.
function subscribe(cb: () => void) {
  window.addEventListener('popstate', cb);
  return () => window.removeEventListener('popstate', cb);
}
function getSnapshot() {
  return window.location.pathname.startsWith('/forms/c/');
}
function getServerSnapshot() {
  return false;
}

export default function FormShellGate({ children }: { children: ReactNode }) {
  const bare = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (bare) return <>{children}</>;
  return <AppShell>{children}</AppShell>;
}
