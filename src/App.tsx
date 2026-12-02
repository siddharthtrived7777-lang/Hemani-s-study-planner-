import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  CloudCheck,
  Compass,
  Download,
  FolderCog,
  LayoutDashboard,
  Menu,
  Moon,
  PenSquare,
  RotateCcw,
  Search,
  Sun,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppTab,
  BoardType,
  Chapter,
  ChapterStatus,
  Class10Subject,
  ExamScorecard,
  FocusTask,
  RoadmapPlan,
  StudyEntry,
  StudyPlannerState,
} from './types';
import { DEFAULT_CLASS10_CHAPTERS, getTodayIso } from './data/class10Data';
import {
  addCustomChapter,
  addDaysIso,
  bucketRevisions,
  calculateStreakStats,
  computeAnalytics,
  createSpacedRevisionsForEntry,
  deleteChapter,
  renameChapter,
  reorderChapter,
} from './utils/studyEngine';
import {
  exportPlannerJson,
  loadPlannerState,
  parseImportedPlannerJson,
  resetToDemoState,
  resetToEmptyState,
  savePlannerState,
} from './utils/storage';
import { DashboardView } from './components/DashboardView';
import { LogStudySessionView } from './components/LogStudySessionView';
import { RoadmapView } from './components/RoadmapView';
import { RevisionsView } from './components/RevisionsView';
import { SyllabusView } from './components/SyllabusView';
import { AnalyticsView } from './components/AnalyticsView';
import { ExamsView } from './components/ExamsView';
import { SearchChapterView } from './components/SearchChapterView';
import { TodaysFocusView } from './components/TodaysFocusView';
import { ManageChaptersView } from './components/ManageChaptersView';

interface NavItem {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SIDEBAR_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'log', label: 'Log Study Session', icon: PenSquare },
  { id: 'roadmap', label: 'AI Study Roadmap', icon: Compass },
  { id: 'revisions', label: 'Spaced Revisions', icon: RotateCcw },
  { id: 'syllabus', label: 'Syllabus Tracker', icon: BookMarked },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'exams', label: 'Exam Scorecard', icon: Award },
  { id: 'search', label: 'Search Chapter', icon: Search },
  { id: 'focus', label: "Today's Focus", icon: Target },
  { id: 'chapters', label: 'Manage Chapters', icon: FolderCog },
];

export default function App() {
  const [state, setState] = useState<StudyPlannerState>(() => loadPlannerState());
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const [syllabusSubjectFilter, setSyllabusSubjectFilter] = useState<Class10Subject | 'All'>('All');
  const [manageChaptersSubject, setManageChaptersSubject] = useState<Class10Subject>('English');
  const [logPrefill, setLogPrefill] = useState<{
    subject?: Class10Subject;
    chapterId?: string;
  }>({});
  const [examsAutoOpenAdd, setExamsAutoOpenAdd] = useState(false);

  const [showResetDialog, setShowResetDialog] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const todayIso = getTodayIso();

  // Persist to localStorage automatically (offline-first)
  useEffect(() => {
    savePlannerState(state);
  }, [state]);

  // Apply dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 3200);
  };

  const analytics = useMemo(
    () =>
      computeAnalytics(
        state.entries,
        state.chapters,
        state.chapterStatuses,
        state.exams,
        todayIso
      ),
    [state.entries, state.chapters, state.chapterStatuses, state.exams, todayIso]
  );

  const streak = useMemo(
    () => calculateStreakStats(state.entries, todayIso, state.studentName),
    [state.entries, todayIso, state.studentName]
  );

  const revisionBuckets = useMemo(
    () => bucketRevisions(state.revisions, todayIso),
    [state.revisions, todayIso]
  );
  const dueRevisionCount = revisionBuckets.overdue.length + revisionBuckets.dueToday.length;

  const navigateTo = (
    tab: AppTab,
    opts?: { subject?: Class10Subject; chapterId?: string; openAddExam?: boolean }
  ) => {
    if (opts?.subject && tab === 'syllabus') {
      setSyllabusSubjectFilter(opts.subject);
    }
    if (opts?.subject && tab === 'chapters') {
      setManageChaptersSubject(opts.subject);
    }
    if (tab === 'log') {
      setLogPrefill({ subject: opts?.subject, chapterId: opts?.chapterId });
    }
    setExamsAutoOpenAdd(Boolean(tab === 'exams' && opts?.openAddExam));
    setActiveTab(tab);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ==================== HANDLERS ====================

  const handleSaveSession = (
    entryInput: Omit<StudyEntry, 'id' | 'createdAt'>,
    options: { scheduleRevisions: boolean }
  ) => {
    const newId = `entry-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newEntry: StudyEntry = {
      ...entryInput,
      id: newId,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => {
      const nextStatuses = { ...prev.chapterStatuses };
      if (!nextStatuses[entryInput.chapterId] || nextStatuses[entryInput.chapterId] === 'not_started') {
        nextStatuses[entryInput.chapterId] = 'in_progress';
      }

      let nextRevisions = prev.revisions;
      if (options.scheduleRevisions) {
        const createdRevs = createSpacedRevisionsForEntry(
          {
            id: entryInput.chapterId,
            name: entryInput.chapterName,
            subject: entryInput.subject,
          },
          entryInput.date,
          newId,
          prev.revisions
        );
        nextRevisions = [...createdRevs, ...prev.revisions];
      }

      return {
        ...prev,
        entries: [newEntry, ...prev.entries],
        chapterStatuses: nextStatuses,
        revisions: nextRevisions,
      };
    });
  };

  const handleDeleteEntry = (entryId: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== entryId),
    }));
  };

  const handleCycleChapterStatus = (chapterId: string) => {
    setState((prev) => {
      const curr = prev.chapterStatuses[chapterId] ?? 'not_started';
      const next: ChapterStatus =
        curr === 'not_started' ? 'in_progress' : curr === 'in_progress' ? 'mastered' : 'not_started';
      return {
        ...prev,
        chapterStatuses: { ...prev.chapterStatuses, [chapterId]: next },
      };
    });
  };

  const handleCompleteRevision = (revisionId: string) => {
    setState((prev) => ({
      ...prev,
      revisions: prev.revisions.map((r) =>
        r.id === revisionId ? { ...r, completed: true, completedDate: todayIso } : r
      ),
    }));
  };

  const handleSnoozeRevision = (revisionId: string, days: number) => {
    setState((prev) => ({
      ...prev,
      revisions: prev.revisions.map((r) =>
        r.id === revisionId ? { ...r, dueDate: addDaysIso(todayIso, days) } : r
      ),
    }));
  };

  const handleDeleteRevision = (revisionId: string) => {
    setState((prev) => ({
      ...prev,
      revisions: prev.revisions.filter((r) => r.id !== revisionId),
    }));
  };

  const handleScheduleChapterRevision = (chapter: Chapter) => {
    setState((prev) => {
      const created = createSpacedRevisionsForEntry(
        chapter,
        todayIso,
        `manual-${Date.now()}`,
        prev.revisions
      );
      return {
        ...prev,
        revisions: [...created, ...prev.revisions],
      };
    });
  };

  const handleAddExam = (examInput: Omit<ExamScorecard, 'id'>) => {
    const newExam: ExamScorecard = {
      ...examInput,
      id: `exam-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      exams: [newExam, ...prev.exams],
    }));
    setExamsAutoOpenAdd(false);
  };

  const handleDeleteExam = (examId: string) => {
    setState((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== examId),
    }));
  };

  const handleAddFocusTask = (taskInput: Omit<FocusTask, 'id' | 'completed'>) => {
    const task: FocusTask = {
      ...taskInput,
      id: `focus-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      completed: false,
    };
    setState((prev) => ({
      ...prev,
      focusTasks: [task, ...prev.focusTasks],
    }));
  };

  const handleToggleFocusTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      focusTasks: prev.focusTasks.map((t) =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      ),
    }));
  };

  const handleDeleteFocusTask = (taskId: string) => {
    setState((prev) => ({
      ...prev,
      focusTasks: prev.focusTasks.filter((t) => t.id !== taskId),
    }));
  };

  const handleAddChapter = (input: {
    name: string;
    subtitle?: string;
    subject: Class10Subject;
    unit: string;
    board: BoardType;
  }) => {
    setState((prev) => ({
      ...prev,
      chapters: addCustomChapter(prev.chapters, input),
    }));
  };

  const handleRenameChapter = (
    chapterId: string,
    newName: string,
    newUnit?: string,
    newSubtitle?: string
  ) => {
    setState((prev) => ({
      ...prev,
      chapters: renameChapter(prev.chapters, chapterId, newName, newUnit, newSubtitle),
    }));
  };

  const handleReorderChapter = (chapterId: string, direction: 'up' | 'down') => {
    setState((prev) => ({
      ...prev,
      chapters: reorderChapter(prev.chapters, chapterId, direction),
    }));
  };

  const handleDeleteChapter = (chapterId: string) => {
    setState((prev) => {
      const nextStatuses = { ...prev.chapterStatuses };
      delete nextStatuses[chapterId];
      return {
        ...prev,
        chapters: deleteChapter(prev.chapters, chapterId),
        chapterStatuses: nextStatuses,
      };
    });
  };

  const handleResetSubjectChapters = (subject: Class10Subject) => {
    const defaultsForSubject = DEFAULT_CLASS10_CHAPTERS.filter((c) => c.subject === subject).map(
      (c) => ({ ...c })
    );
    setState((prev) => ({
      ...prev,
      chapters: [
        ...prev.chapters.filter((c) => c.subject !== subject),
        ...defaultsForSubject,
      ],
    }));
  };

  const handleExportBackup = () => {
    const json = exportPlannerJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hemani-class10-planner-${todayIso}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported to JSON file.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedPlannerJson(String(reader.result ?? ''));
      if (!parsed) {
        showToast('Invalid backup JSON file.');
        return;
      }
      setState(parsed);
      setDrawerOpen(false);
      showToast('Backup restored successfully!');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleHamburgerClick = () => {
    if (window.innerWidth >= 1024) {
      setDesktopSidebarOpen((v) => !v);
    } else {
      setDrawerOpen((v) => !v);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0b1324] text-slate-200 select-none">
      {/* Drawer Header */}
      <div className="px-5 py-4 border-b border-slate-800/90 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-400/30 flex items-center justify-center shrink-0 text-teal-400">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-wide text-white truncate">
              HEMANI&apos;S PLANNER
            </div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-teal-400">
              SPACED REPETITION
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Exact 10-Item Menu in Locked Order */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1" aria-label="Main navigation">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-colors ${
                isActive
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'revisions' && dueRevisionCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {dueRevisionCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Controls: APPEARANCE, DATABASE BACKUP, RESET APPLICATION */}
      <div className="p-4 border-t border-slate-800/90 space-y-4">
        {/* APPEARANCE */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 px-1">
            APPEARANCE
          </div>
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center justify-between transition-colors"
          >
            <span className="flex items-center gap-2">
              {state.darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-400" aria-hidden="true" />
              )}
              <span>{state.darkMode ? 'Switch to Light' : 'Switch to Dark'}</span>
            </span>
          </button>
        </div>

        {/* DATABASE BACKUP */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500 px-1">
            DATABASE BACKUP
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-teal-400" aria-hidden="true" />
              Export
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
              Import
            </button>
          </div>
        </div>

        {/* RESET APPLICATION */}
        <div>
          <button
            type="button"
            onClick={() => {
              setShowResetDialog(true);
              setDrawerOpen(false);
            }}
            className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-950/50 hover:bg-rose-900/60 border border-rose-900/80 text-xs font-extrabold uppercase tracking-wider text-rose-300 inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            RESET APPLICATION
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <input
        ref={importInputRef}
        type="file"
        accept="application/json"
        onChange={handleImportFile}
        className="hidden"
        aria-label="Import backup JSON file"
      />

      {/* STICKY NAVY TOP BAR */}
      <header className="sticky top-0 z-30 h-14 bg-[#0f172a] text-white border-b border-slate-800 shadow-xs px-3.5 sm:px-5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigateTo('dashboard')}
          className="flex items-center gap-2.5 min-w-0 text-left group"
        >
          <span className="w-8 h-8 rounded-lg bg-teal-500/20 border border-teal-400/30 flex items-center justify-center text-teal-400 shrink-0">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-xs sm:text-sm font-extrabold tracking-wider uppercase text-white truncate">
            HEMANI&apos;S STUDY PLANNER
          </span>
        </button>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Cloud Sync-Status Icon (Offline-first saved on device) */}
          <button
            type="button"
            onClick={() => showToast('Offline-first sync active — all changes saved automatically.')}
            aria-label="Sync status: Saved offline on device"
            title="Offline-first sync active — saved locally"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-teal-400 hover:bg-slate-800 transition-colors"
          >
            <CloudCheck className="w-5 h-5" aria-hidden="true" />
          </button>

          {/* Dark / Light Moon Toggle */}
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, darkMode: !prev.darkMode }))}
            aria-label={state.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {state.darkMode ? (
              <Sun className="w-5 h-5 text-amber-300" aria-hidden="true" />
            ) : (
              <Moon className="w-5 h-5" aria-hidden="true" />
            )}
          </button>

          {/* Hamburger Menu Button */}
          <button
            type="button"
            onClick={handleHamburgerClick}
            aria-label="Toggle navigation menu"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-white hover:bg-slate-800 transition-colors"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* BODY LAYOUT: Dark Sidebar Drawer + Main Content */}
      <div className="flex-1 flex min-h-0">
        {/* Desktop Persistent Dark Sidebar (toggleable via hamburger) */}
        {desktopSidebarOpen && (
          <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 sticky top-14 h-[calc(100vh-3.5rem)]">
            {sidebarContent}
          </aside>
        )}

        {/* Mobile Slide-Out Dark Sidebar Drawer */}
        {drawerOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Screen Container */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 py-5">
          {statusNotice && (
            <div
              role="status"
              className="max-w-3xl mx-auto mb-4 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs sm:text-sm font-semibold shadow-sm"
            >
              {statusNotice}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              onNavigate={navigateTo}
              onUpdateExamDate={(newDate) =>
                setState((prev) => ({ ...prev, examDate: newDate }))
              }
              onToggleFocusTask={handleToggleFocusTask}
            />
          )}

          {activeTab === 'log' && (
            <LogStudySessionView
              chapters={state.chapters}
              entries={state.entries}
              initialSubject={logPrefill.subject}
              initialChapterId={logPrefill.chapterId}
              onSaveSession={handleSaveSession}
              onDeleteEntry={handleDeleteEntry}
            />
          )}

          {activeTab === 'roadmap' && (
            <RoadmapView
              chapters={state.chapters}
              chapterStatuses={state.chapterStatuses}
              examDate={state.examDate}
              todayIso={todayIso}
              suggestedWeakSubjects={analytics.suggestedWeakSubjects}
              savedRoadmap={state.savedRoadmap}
              streak={streak.currentStreak}
              recentSubject={state.entries[0]?.subject}
              onSaveRoadmap={(plan: RoadmapPlan) =>
                setState((prev) => ({ ...prev, savedRoadmap: plan }))
              }
              onAddBlockToFocus={handleAddFocusTask}
            />
          )}

          {activeTab === 'revisions' && (
            <RevisionsView
              buckets={revisionBuckets}
              chapters={state.chapters}
              todayIso={todayIso}
              onCompleteRevision={handleCompleteRevision}
              onSnoozeRevision={handleSnoozeRevision}
              onDeleteRevision={handleDeleteRevision}
              onScheduleChapterRevisions={handleScheduleChapterRevision}
            />
          )}

          {activeTab === 'syllabus' && (
            <SyllabusView
              chapters={state.chapters}
              chapterStatuses={state.chapterStatuses}
              selectedSubject={syllabusSubjectFilter}
              onSelectSubject={setSyllabusSubjectFilter}
              onCycleStatus={handleCycleChapterStatus}
              onLogChapter={(ch) =>
                navigateTo('log', { subject: ch.subject, chapterId: ch.id })
              }
              onOpenManageChapters={(sub) => navigateTo('chapters', { subject: sub })}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              analytics={analytics}
              onLogWeakChapter={(sub, chName) => {
                const match = state.chapters.find(
                  (c) => c.subject === sub && c.name.toLowerCase() === chName.toLowerCase()
                );
                navigateTo('log', { subject: sub, chapterId: match?.id });
              }}
            />
          )}

          {activeTab === 'exams' && (
            <ExamsView
              exams={state.exams}
              autoOpenAdd={examsAutoOpenAdd}
              onAddExam={handleAddExam}
              onDeleteExam={handleDeleteExam}
            />
          )}

          {activeTab === 'search' && (
            <SearchChapterView
              chapters={state.chapters}
              chapterStatuses={state.chapterStatuses}
              entries={state.entries}
              revisions={state.revisions}
              onCycleStatus={handleCycleChapterStatus}
              onLogForChapter={(sub, chId) =>
                navigateTo('log', { subject: sub, chapterId: chId })
              }
            />
          )}

          {activeTab === 'focus' && (
            <TodaysFocusView
              focusTasks={state.focusTasks}
              onAddFocusTask={handleAddFocusTask}
              onToggleFocusTask={handleToggleFocusTask}
              onDeleteFocusTask={handleDeleteFocusTask}
              onLogForSubject={(sub) => navigateTo('log', { subject: sub })}
            />
          )}

          {activeTab === 'chapters' && (
            <ManageChaptersView
              chapters={state.chapters}
              initialSubject={manageChaptersSubject}
              onAddChapter={handleAddChapter}
              onRenameChapter={handleRenameChapter}
              onReorderChapter={handleReorderChapter}
              onDeleteChapter={handleDeleteChapter}
              onResetSubjectChapters={handleResetSubjectChapters}
              onBackToSyllabus={() => navigateTo('syllabus')}
            />
          )}
        </main>
      </div>

      {/* Inline Reset Application Confirmation Dialog */}
      {showResetDialog && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="reset-dialog-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Reset Application Data
              </h2>
              <button
                type="button"
                onClick={() => setShowResetDialog(false)}
                aria-label="Close reset dialog"
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Choose whether to restore the sample Class 10 demo dataset or clear all sessions and
              start completely fresh with 0 entries.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setState(resetToDemoState());
                  setShowResetDialog(false);
                  showToast('Restored Class 10 sample demo data.');
                }}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold"
              >
                Restore Sample Demo Data
              </button>
              <button
                type="button"
                onClick={() => {
                  setState(resetToEmptyState());
                  setShowResetDialog(false);
                  showToast('Started fresh with 0 study sessions.');
                }}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold"
              >
                Clear All Data (Start at 0 days)
              </button>
              <button
                type="button"
                onClick={() => setShowResetDialog(false)}
                className="w-full min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
