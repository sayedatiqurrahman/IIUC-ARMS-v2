'use client';

import Link from 'next/link';
import { useAppStore } from '@/lib/store';
import CertFormBuilder from '@/components/certificates/CertFormBuilder';

export default function StudioFormsPage() {
  const profile = useAppStore(s => s.profile);

  if (!profile.email) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <i className="fas fa-rectangle-list text-qsis text-4xl mb-4"></i>
        <h2 className="text-lg font-bold text-dark-text mb-2">Sign in to use Forms</h2>
        <p className="text-sm text-dark-text2 max-w-md">Build Google-Form style forms and quizzes, share a unique link, and collect responses — English + Bangla, themes, auto-close, auto-grading.</p>
        <Link href="/studio" className="text-qsis text-sm hover:underline no-underline mt-3"><i className="fas fa-arrow-left mr-1"></i>Back to Studio</Link>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] max-w-5xl mx-auto">
      <div className="mb-5">
        <Link href="/studio" className="text-qsis text-xs hover:underline no-underline"><i className="fas fa-arrow-left mr-1"></i>Back to Studio</Link>
        <h1 className="text-xl font-bold text-dark-text flex items-center gap-2 mt-2">
          <i className="fas fa-rectangle-list text-qsis"></i> Forms
        </h1>
        <p className="text-[0.78rem] text-dark-text2 mt-1 max-w-xl">
          Standalone Google-Form style builder — forms and auto-graded quizzes with your own fields, Bangla/English labels, themes, and auto-close by response limit or deadline. Certificate forms tied to events live inside Certificate Studio organizations/clubs.
        </p>
      </div>
      <CertFormBuilder kind="standalone" pageMode />
    </div>
  );
}
