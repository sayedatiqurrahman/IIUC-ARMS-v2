"use client";
import { resolveDepartment, getDepartmentDisplayName, FACULTIES } from '@/lib/departments';
import { getOnboardingData } from '@/lib/onboarding-storage';
import { config } from '@/lib/config';
import CustomSelect from '@/components/CustomSelect';
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import dynamic from 'next/dynamic';
// Each routine tab loads only when opened (class / exam / seat plan / teacher).
const RoutineView = dynamic(() => import('@/components/views/RoutineView'), { ssr: false });
const ExamRoutineView = dynamic(() => import('@/components/views/ExamRoutineView'), { ssr: false });
const SeatPlanView = dynamic(() => import('@/components/views/SeatPlanView'), { ssr: false });
const TeacherRoutineView = dynamic(() => import('@/components/routine/TeacherRoutineView'), { ssr: false });
import { useAppStore } from '@/lib/store';
import { isTeacherUser } from '@/lib/roles';

type RoutineTab = 'class' | 'exam' | 'seatplan' | 'teacher';

const TAB_KEYS: RoutineTab[] = ['class', 'exam', 'seatplan', 'teacher'];

export default function RoutinePage() {
  const { data: session } = useSession();
  const profile = useAppStore(s => s.profile);
  const email = (session as any)?.user?.email || profile.email || '';
  const canUseTeacherTab = isTeacherUser(email, profile);

  const [tab, setTab] = useState<RoutineTab>('class');
  const [teacherName, setTeacherName] = useState('');
  const appliedRef = useRef(false);
  const [personalDept, setPersonalDept] = useState<string>('');
  const [deptChoice, setDeptChoice] = useState<string>('__mine');

  // Auto-sync the department from the user's personalization (profile, then
  // onboarding), so routing follows their department by default.
  useEffect(() => {
    if (personalDept) return;
    const resolved = profile?.department ? resolveDepartment(profile.department) : '';
    if (resolved) { setPersonalDept(resolved); return; }
    const onboard = getOnboardingData();
    if (onboard?.department) {
      const r = resolveDepartment(onboard.department);
      if (r) setPersonalDept(r);
    }
  }, [profile?.department, personalDept]);

  const effectiveRole = config.getEffectiveRole(email, profile.role);
  const canBrowseAllDepts = !!email && (config.ownerEmails.includes(email) || effectiveRole === 'admin' || effectiveRole === 'manager');
  const deptMode: 'specific' | 'all' = canBrowseAllDepts && deptChoice === '__all' ? 'all' : 'specific';
  const dept = deptMode === 'all' ? '' : deptChoice === '__mine' ? personalDept : deptChoice;

  const deptOptions = useMemo(() => [
    {
      value: '__mine',
      label: personalDept ? `My Department — ${getDepartmentDisplayName(personalDept)}` : 'My Department',
      icon: 'fa-user-check',
    },
    { value: '__all', label: 'All Departments', icon: 'fa-globe' },
    ...FACULTIES.flatMap(f => f.departments.map(d => ({
      value: d.id,
      label: `${d.shortName} — ${d.name}`,
      icon: d.icon || 'fa-building',
      group: f.name,
    }))),
  ], [personalDept]);

  useEffect(() => {
    if (appliedRef.current) return;
    appliedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab') as RoutineTab | null;
    if (t && TAB_KEYS.includes(t)) {
      setTab(t === 'teacher' && !canUseTeacherTab ? 'class' : t);
    }
    const teacher = params.get('teacher');
    if (teacher) setTeacherName(teacher);
  }, [canUseTeacherTab]);

  const changeTab = useCallback((next: RoutineTab) => {
    setTab(next);
    const params = new URLSearchParams(window.location.search);
    params.set('tab', next);
    window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
  }, []);

  const handleTeacherChange = useCallback((name: string) => {
    setTeacherName(name);
    const params = new URLSearchParams(window.location.search);
    params.set('tab', 'teacher');
    if (name) params.set('teacher', name);
    else params.delete('teacher');
    window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
  }, []);

  const tabBtn = (key: RoutineTab, label: string, shortLabel: string, icon: string) => (
    <button
      onClick={() => changeTab(key)}
      className={`flex-1 flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-2.5 rounded-lg text-[0.75rem] sm:text-[0.82rem] font-semibold transition-all cursor-pointer border-none ${
        tab === key ? 'bg-qsis text-white' : 'bg-transparent text-dark-text2 hover:text-dark-text hover:bg-dark-bg3'
      }`}
    >
      <i className={icon}></i>
      <span className="sm:hidden">{shortLabel}</span>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );

  return (
    <div>
      <header className="mb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-dark-text mb-1">Class &amp; Exam Routine</h1>
        <p className="text-xs sm:text-sm text-dark-text2 max-w-2xl leading-relaxed">
          Browse class routines, exam routines, seat plans, and teacher schedules for every department at IIUC.
        </p>
      </header>
      {canBrowseAllDepts && (
        <div className="mb-4 max-w-md">
          <label className="text-[0.78rem] font-semibold text-dark-text mb-2 block">Department</label>
          <CustomSelect
            options={deptOptions}
            value={deptChoice}
            onChange={setDeptChoice}
            placeholder="Select department..."
            searchable
            size="md"
          />
        </div>
      )}
      <div className="flex gap-1 mb-5 p-1 bg-dark-bg2 border border-dark-border rounded-xl">
        {tabBtn('class', 'Class Routine', 'Class', 'fas fa-calendar-alt')}
        {tabBtn('exam', 'Exam Routine', 'Exam', 'fas fa-file-alt')}
        {tabBtn('seatplan', 'Seat Plan', 'Seat', 'fas fa-chair')}
        {canUseTeacherTab && tabBtn('teacher', 'My Routine', 'Mine', 'fas fa-chalkboard-teacher')}
      </div>

      {tab === 'class' && <RoutineView dept={dept} deptMode={deptMode} />}
      {tab === 'exam' && <ExamRoutineView dept={dept} />}
      {tab === 'seatplan' && <SeatPlanView dept={dept} />}
      {canUseTeacherTab && tab === 'teacher' && <TeacherRoutineView initialTeacher={teacherName || undefined} onTeacherChange={handleTeacherChange} />}
    </div>
  );
}
