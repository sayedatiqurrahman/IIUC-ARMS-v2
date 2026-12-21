'use client';

import { useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

// Public certificate forms (/forms/c/*) render WITHOUT the application shell:
// no header/sidebar/navigation, and the heavy AppShell chunk is never
// downloaded for those pages (dynamic import only fires for shell routes).
const AppShell = dynamic(() => import('@/components/app-shell'), { ssr: false });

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
