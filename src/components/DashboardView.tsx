import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  RotateCcw,
  Scale,
  Share2,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  AppTab,
  Class10Subject,
  FocusTask,
  StudyPlannerState,
  TomorrowGoal,
} from '../types';
import {
  STUDY_TYPES,
  STUDY_TYPE_DOT_COLORS,
  STUDY_TYPE_SHORT_LABELS,
  SUBJECTS,
  SUBJECT_META,
  getTodayIso,
} from '../data/class10Data';
import {
  addDaysIso,
  bucketRevisions,
  calculateStreakStats,
  computeExamSummary,
  computeProgressBlocks,
  computeSubjectTimeAllocation,
  computeTodayStudyLoad,
  computeTopStudiedChapters,
  computeWeeklyBalanceStatus,
  formatMinutes,
  formatShortDate,
} from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface DashboardViewProps {
  state: StudyPlannerState;
  onNavigate: (
    tab: AppTab,
    opts?: { subject?: Class10Subject; chapterId?: string; openAddExam?: boolean }
  ) => void;
  onUpdateExamDate: (newDate: string) => void;
  onToggleFocusTask: (taskId: string) => void;
  onDeleteFocusTask: (taskId: string) => void;
  onAddTomorrowGoal: (title: string, category: 'General' | Class10Subject) => void;
  onToggleTomorrowGoal: (goalId: string) => void;
  onDeleteTomorrowGoal: (goalId: string) => void;
  onCompleteRevision: (revisionId: string) => void;
  onDeleteRevision: (revisionId: string) => void;
}

function getTimeBasedMessage(streakDays: number): string {
  const hour = new Date().getHours();
  const morningMsgs = [
    "Hey Hemani, hope you're feeling focused! Let's conquer some tough chapters today.",
    'Good morning, Hemani! A crisp morning study block sets up a calm, confident board prep day.',
  ];
  const afternoonMsgs = [
    'Good afternoon, Hemani! Keep your Class 10 rhythm steady — one focused chapter at a time.',
    'Nice steady pace, Hemani! A short practice drill this afternoon makes formulas stick.',
  ];
  const eveningMsgs = [
    'Good evening, Hemani! A calm spaced revision session now locks everything into memory.',
    "You're doing great, Hemani! Wrap up today's key chapters and plan tomorrow's quick goals.",
  ];
  const pool = hour < 12 ? morningMsgs : hour < 17 ? afternoonMsgs : eveningMsgs;
  const idx = (new Date().getDate() + streakDays) % pool.length;
  return pool[idx];
}

function formatHoursShort(totalMinutes: number): string {
  const hrs = Math.round((totalMinutes / 60) * 10) / 10;
  return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'}`;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onNavigate,
  onUpdateExamDate,
  onToggleFocusTask,
  onDeleteFocusTask,
  onAddTomorrowGoal,
  onToggleTomorrowGoal,
  onDeleteTomorrowGoal,
  onCompleteRevision,
  onDeleteRevision,
}) => {
  const todayIso = getTodayIso();
  const tomorrowIso = addDaysIso(todayIso, 1);

  const [allocMode, setAllocMode] = useState<'all' | 'today'>('all');
  const [shareToast, setShareToast] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [goalCategory, setGoalCategory] = useState<'General' | Class10Subject>('General');

  const streak = useMemo(
    () => calculateStreakStats(state.entries, todayIso, state.studentName),
    [state.entries, todayIso, state.studentName]
  );

  const todayLoad = useMemo(
    () => computeTodayStudyLoad(state.entries, todayIso, state.dailyGoalMinutes),
    [state.entries, todayIso, state.dailyGoalMinutes]
  );

  const progressBlocks = useMemo(
    () => computeProgressBlocks(state.entries, todayIso),
    [state.entries, todayIso]
  );

  const weeklyBalance = useMemo(
    () => computeWeeklyBalanceStatus(state.entries, todayIso),
    [state.entries, todayIso]
  );

  const subjectAllocation = useMemo(
    () => computeSubjectTimeAllocation(state.entries, allocMode, todayIso),
    [state.entries, allocMode, todayIso]
  );

  const topChapters = useMemo(
    () => computeTopStudiedChapters(state.entries, 5),
    [state.entries]
  );

  const revisionBuckets = useMemo(
    () => bucketRevisions(state.revisions, todayIso),
    [state.revisions, todayIso]
  );

  const dueRevisions = useMemo(
    () => [...revisionBuckets.overdue, ...revisionBuckets.dueToday],
    [revisionBuckets]
  );

  const tomorrowRevisions = useMemo(
    () => state.revisions.filter((r) => !r.completed && r.dueDate === tomorrowIso),
    [state.revisions, tomorrowIso]
  );

  const carriedOverTodayGoals: TomorrowGoal[] = useMemo(
    () => (state.tomorrowGoals ?? []).filter((g) => g.targetDate <= todayIso),
    [state.tomorrowGoals, todayIso]
  );

  const upcomingTomorrowGoals: TomorrowGoal[] = useMemo(
    () => (state.tomorrowGoals ?? []).filter((g) => g.targetDate >= tomorrowIso),
    [state.tomorrowGoals, tomorrowIso]
  );

  const allFocusTasks: FocusTask[] = state.focusTasks ?? [];
  const activeFocusTasks: FocusTask[] = allFocusTasks.filter((t) => !t.completed);
  const activeCarriedGoals: TomorrowGoal[] = carriedOverTodayGoals.filter((g) => !g.completed);
  const todayActiveCount =
    activeFocusTasks.length + activeCarriedGoals.length + dueRevisions.length;
  const todayTotalDisplayCount =
    allFocusTasks.length + carriedOverTodayGoals.length + dueRevisions.length;
  const tomorrowSetCount =
    upcomingTomorrowGoals.filter((g) => !g.completed).length + tomorrowRevisions.length;

  const latestExam = useMemo(() => {
    if (state.exams.length === 0) return null;
    return [...state.exams].sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [state.exams]);

  const latestExamSummary = latestExam ? computeExamSummary(latestExam) : null;

  const handleAddGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalInput.trim()) return;
    onAddTomorrowGoal(goalInput.trim(), goalCategory);
    setGoalInput('');
  };

  const handleWhatsAppShare = async () => {
    const typeLines = STUDY_TYPES.map(
      (t) => `${STUDY_TYPE_SHORT_LABELS[t]}: ${formatMinutes(todayLoad.byStudyType[t])}`
    ).join(' | ');
    const shareText = `Hemani's Class 10 Study Update (${formatShortDate(todayIso)})\nToday's Total: ${todayLoad.totalHours} hours total (${todayLoad.targetPercent}% of ${Math.round(
      state.dailyGoalMinutes / 60
    )}h target)\nStreak: ${streak.currentStreak} days\nBreakdown: ${typeLines}`;
    try {
      await navigator.clipboard.writeText(shareText);
    } catch {
      // Clipboard API fallback
    }
    setShareToast(true);
    window.setTimeout(() => setShareToast(false), 2600);
  };

  // SVG Donut ring geometry
  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.min(100, todayLoad.targetPercent) / 100);

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      {/* ROW 1: Header with label "CLASS 10 STUDY PLANNER", title "Overview Dashboard", orange streak chip & exam date pill */}
      <PageHeader
        title="Overview Dashboard"
        examDate={state.examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
        streakDays={streak.currentStreak}
      />

      {/* ROW 2: Full-width blue-to-indigo gradient hero card */}
      <section className="rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 p-5 sm:p-6 text-white shadow-md relative overflow-hidden">
        <div
          className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none"
          aria-hidden="true"
        />
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-blue-100">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            CLASS 10 BOARD PREP CONSOLE
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Hello Hemani! 👋
          </h2>
          <p className="text-sm text-blue-50/95 leading-relaxed max-w-2xl">
            {getTimeBasedMessage(streak.currentStreak)}{' '}
            {streak.currentStreak >= 3 ? (
              <span className="font-bold text-white">
                Great streak, Hemani! ({streak.currentStreak} days strong)
              </span>
            ) : null}
          </p>
        </div>
      </section>

      {/* ROW 3: Two cards side by side — TODAY'S TASKS & TOMORROW'S GOAL */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* TODAY'S TASKS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  TODAY&apos;S TASKS
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 tabular-nums">
                  {todayActiveCount} Active
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('focus')}
                className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                Today&apos;s Focus
              </button>
            </div>

            {todayTotalDisplayCount === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-6 text-center space-y-1">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  All tasks clear for today!
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add custom goals for tomorrow or celebrate your free schedule.
                </p>
              </div>
            ) : (
              <ul className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                {dueRevisions.slice(0, 4).map((rev) => {
                  const meta = SUBJECT_META[rev.subject];
                  const isOverdue = rev.dueDate < todayIso;
                  return (
                    <li
                      key={rev.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-teal-50/60 dark:bg-teal-950/25 border border-teal-200/60 dark:border-teal-800/50"
                    >
                      <div className="flex items-start gap-2.5 text-left flex-1 min-w-0">
                        <RotateCcw
                          className="w-4 h-4 mt-0.5 shrink-0 text-teal-600 dark:text-teal-400"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-semibold text-slate-900 dark:text-white truncate ${getChapterTextClass(
                              rev.subject
                            )}`}
                          >
                            Revise: {rev.chapterName}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                            <span className="font-bold" style={{ color: meta.hex }}>
                              {rev.subject}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500 dark:text-slate-400">
                              Day {rev.intervalDays}
                            </span>
                            {isOverdue && (
                              <span className="text-rose-600 dark:text-rose-400 font-bold">
                                · Overdue
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onCompleteRevision(rev.id)}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 transition-colors"
                          aria-label={`Mark revision ${rev.chapterName} done`}
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRevision(rev.id)}
                          aria-label={`Delete revision ${rev.chapterName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}

                {carriedOverTodayGoals.map((goal) => {
                  const isSub = goal.category !== 'General';
                  const meta = isSub ? SUBJECT_META[goal.category as Class10Subject] : null;
                  return (
                    <li
                      key={goal.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex items-start gap-2.5 text-left flex-1 min-w-0">
                        {goal.completed ? (
                          <CheckCircle2
                            className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-4 h-4 mt-0.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium ${
                              goal.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            } ${isSub ? getChapterTextClass(goal.category as Class10Subject) : ''}`}
                          >
                            {goal.title}
                          </div>
                          <div
                            className="text-[11px] font-semibold mt-0.5"
                            style={{ color: meta?.hex ?? '#64748b' }}
                          >
                            {goal.category} · Carried over
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleTomorrowGoal(goal.id)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                            goal.completed
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                          aria-label={
                            goal.completed
                              ? `Undo completed goal ${goal.title}`
                              : `Mark goal ${goal.title} done`
                          }
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          {goal.completed ? 'Done ✓' : 'Done'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTomorrowGoal(goal.id)}
                          aria-label={`Delete goal ${goal.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}

                {allFocusTasks.slice(0, 6).map((task) => {
                  const meta = SUBJECT_META[task.subject];
                  return (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex items-start gap-2.5 text-left flex-1 min-w-0">
                        {task.completed ? (
                          <CheckCircle2
                            className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-4 h-4 mt-0.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium ${
                              task.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            } ${getChapterTextClass(task.subject)}`}
                          >
                            {task.title}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] mt-0.5">
                            <span className="font-semibold" style={{ color: meta.hex }}>
                              {task.subject}
                            </span>
                            <span className="text-slate-300 dark:text-slate-600">·</span>
                            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                              {task.targetMinutes}m
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFocusTask(task.id)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                            task.completed
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                          aria-label={
                            task.completed
                              ? `Undo completed task ${task.title}`
                              : `Mark task ${task.title} done`
                          }
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          {task.completed ? 'Done ✓' : 'Done'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFocusTask(task.id)}
                          aria-label={`Delete task ${task.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('revisions')}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300"
            >
              <span>Open Interactive Revision Dashboard →</span>
            </button>
          </div>
        </section>

        {/* TOMORROW'S GOAL */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  TOMORROW&apos;S GOAL
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 tabular-nums">
                  {tomorrowSetCount} Set
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                {formatShortDate(tomorrowIso)}
              </span>
            </div>

            {/* Add Custom Goal Input Row */}
            <form onSubmit={handleAddGoalSubmit} className="flex items-center gap-2">
              <label htmlFor="tomorrow-goal-input" className="sr-only">
                Plan custom goal for tomorrow
              </label>
              <input
                id="tomorrow-goal-input"
                type="text"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder="Plan custom goal for tomorrow…"
                className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <label htmlFor="tomorrow-goal-cat" className="sr-only">
                Goal category
              </label>
              <select
                id="tomorrow-goal-cat"
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value as 'General' | Class10Subject)}
                className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 max-w-[116px]"
              >
                <option value="General">General</option>
                {SUBJECTS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                aria-label="Add tomorrow's goal"
                className="h-10 w-10 rounded-xl bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            {tomorrowSetCount === 0 && upcomingTomorrowGoals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-5 text-center space-y-1">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  No goals set for tomorrow yet.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add a custom goal above or watch tomorrow&apos;s revisions auto-appear!
                </p>
              </div>
            ) : (
              <ul className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                {tomorrowRevisions.map((rev) => {
                  const meta = SUBJECT_META[rev.subject];
                  return (
                    <li
                      key={rev.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-100 dark:border-indigo-900/50"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <div className="min-w-0">
                          <div
                            className={`text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate ${getChapterTextClass(
                              rev.subject
                            )}`}
                          >
                            {rev.chapterName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Auto-scheduled Day {rev.intervalDays} revision · {rev.subject}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onCompleteRevision(rev.id)}
                          className="px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 transition-colors"
                          aria-label={`Mark revision ${rev.chapterName} done`}
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRevision(rev.id)}
                          aria-label={`Delete revision ${rev.chapterName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}

                {upcomingTomorrowGoals.map((goal) => {
                  const isSub = goal.category !== 'General';
                  const meta = isSub ? SUBJECT_META[goal.category as Class10Subject] : null;
                  return (
                    <li
                      key={goal.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                    >
                      <div className="flex items-start gap-2 text-left flex-1 min-w-0">
                        {goal.completed ? (
                          <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-xs sm:text-sm font-medium ${
                              goal.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            } ${isSub ? getChapterTextClass(goal.category as Class10Subject) : ''}`}
                          >
                            {goal.title}
                          </div>
                          <span
                            className="text-[11px] font-semibold"
                            style={{ color: meta?.hex ?? '#64748b' }}
                          >
                            {goal.category}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleTomorrowGoal(goal.id)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                            goal.completed
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                          aria-label={
                            goal.completed
                              ? `Undo completed tomorrow goal ${goal.title}`
                              : `Mark tomorrow goal ${goal.title} done`
                          }
                        >
                          <Check className="w-3 h-3" aria-hidden="true" />
                          {goal.completed ? 'Done ✓' : 'Done'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTomorrowGoal(goal.id)}
                          aria-label={`Delete tomorrow goal ${goal.title}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <p className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Note: Goals set for tomorrow carry over automatically!
          </p>
        </section>
      </div>

      {/* ROW 4: Full-width yellow WEEKLY BALANCE STATUS card */}
      <section className="rounded-2xl bg-amber-50/95 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                WEEKLY BALANCE STATUS
              </h2>
            </div>
            <p className="text-sm font-bold text-amber-950 dark:text-amber-100">
              {weeklyBalance.tone === 'balanced'
                ? 'Balanced week so far — keep it up.'
                : weeklyBalance.statusLabel}
            </p>
            <p className="text-xs text-amber-900/80 dark:text-amber-200/85 leading-relaxed">
              {weeklyBalance.summary}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('focus')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors"
          >
            Analyze Balance →
          </button>
        </div>
      </section>

      {/* ROW 5: Three cards side by side — TODAY'S STUDY LOAD, TOTAL PROGRESS BLOCKS, SUBJECT TIME ALLOCATION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card 5A: TODAY'S STUDY LOAD */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                TODAY&apos;S STUDY LOAD
              </h2>
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
              >
                {shareToast ? (
                  <>
                    <Check className="w-3 h-3" aria-hidden="true" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Share2 className="w-3 h-3" aria-hidden="true" />
                    WhatsApp
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl p-3.5">
              <div className="min-w-0 space-y-1">
                <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {todayLoad.totalHours} hours total
                </div>
                {todayLoad.totalMinutes === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">
                    No study logs today yet. Start a session or log your classes!
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatMinutes(todayLoad.totalMinutes)} of{' '}
                    {(state.dailyGoalMinutes / 60).toFixed(1)}h target
                  </p>
                )}
              </div>

              {/* Donut TARGET Ring */}
              <div
                className="relative w-20 h-20 shrink-0 flex items-center justify-center"
                aria-label={`Daily study target ${todayLoad.targetPercent}% complete`}
              >
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 96 96">
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-slate-200 dark:text-slate-700"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={ringRadius}
                    fill="none"
                    stroke="#0d9488"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums leading-none">
                    {todayLoad.targetPercent}%
                  </span>
                  <span className="text-[8px] font-extrabold uppercase tracking-wider text-teal-600 dark:text-teal-400 mt-0.5">
                    TARGET
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 6-item breakdown with coloured dots */}
          <div className="grid grid-cols-3 gap-2">
            {STUDY_TYPES.map((type) => {
              const mins = todayLoad.byStudyType[type] ?? 0;
              return (
                <div
                  key={type}
                  className="rounded-xl p-2 bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: STUDY_TYPE_DOT_COLORS[type] }}
                    />
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                      {STUDY_TYPE_SHORT_LABELS[type]}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                    {formatMinutes(mins)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Card 5B: TOTAL PROGRESS BLOCKS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs flex flex-col justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              TOTAL PROGRESS BLOCKS
            </h2>
          </div>

          <div className="space-y-2.5 flex-1 flex flex-col justify-center">
            <div className="rounded-xl p-3.5 bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/50 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-blue-700 dark:text-blue-300">This Week</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {progressBlocks.thisWeekSessions} sessions
                </div>
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {(progressBlocks.thisWeekMinutes / 60).toFixed(1)} hrs
              </div>
            </div>

            <div className="rounded-xl p-3.5 bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  This Month
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {progressBlocks.thisMonthSessions} sessions
                </div>
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {(progressBlocks.thisMonthMinutes / 60).toFixed(1)} hrs
              </div>
            </div>

            <div className="rounded-xl p-3.5 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Lifetime Prep
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  {progressBlocks.lifetimeSessions} sessions
                </div>
              </div>
              <div className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {(progressBlocks.lifetimeMinutes / 60).toFixed(1)} hrs
              </div>
            </div>
          </div>
        </section>

        {/* Card 5C: SUBJECT TIME ALLOCATION */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              SUBJECT TIME ALLOCATION
            </h2>
            <div
              className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5"
              role="group"
              aria-label="Subject allocation timeframe"
            >
              <button
                type="button"
                onClick={() => setAllocMode('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  allocMode === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                All Days
              </button>
              <button
                type="button"
                onClick={() => setAllocMode('today')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  allocMode === 'today'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Today
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              All-Time Color Distribution
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              {subjectAllocation.totalMinutes > 0 ? (
                subjectAllocation.rows.map((row) =>
                  row.minutes > 0 ? (
                    <div
                      key={row.subject}
                      style={{
                        width: `${(row.minutes / subjectAllocation.totalMinutes) * 100}%`,
                        backgroundColor: SUBJECT_META[row.subject].hex,
                      }}
                      title={`${row.subject}: ${row.hours}h (${row.percent}%)`}
                    />
                  ) : null
                )
              ) : (
                <div className="w-full h-full bg-slate-200 dark:bg-slate-700/60" />
              )}
            </div>
          </div>

          {/* 6 Subject Rows with colour dot, hours, and progress bar */}
          <div className="space-y-2.5">
            {subjectAllocation.rows.map((row) => {
              const meta = SUBJECT_META[row.subject];
              return (
                <button
                  key={row.subject}
                  type="button"
                  onClick={() => onNavigate('syllabus', { subject: row.subject })}
                  className="w-full text-left group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: meta.hex }}
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate group-hover:underline">
                        {meta.label}
                      </span>
                    </span>
                    <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                      {row.hours}h <span className="text-slate-400 font-medium">({row.percent}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${row.percent}%`,
                        backgroundColor: meta.hex,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* ROW 6: Two cards side by side — TOP STUDIED CHAPTERS & LATEST EXAM SCORECARD */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* TOP STUDIED CHAPTERS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                TOP STUDIED CHAPTERS
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('syllabus')}
              className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
            >
              View Syllabus →
            </button>
          </div>

          {topChapters.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Log your first study session to see your most-studied Class 10 chapters here.
            </p>
          ) : (
            <ol className="space-y-2">
              {topChapters.map((item) => {
                const meta = SUBJECT_META[item.subject];
                return (
                  <li
                    key={`${item.subject}-${item.chapterName}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold text-slate-900 dark:text-white truncate ${getChapterTextClass(
                          item.subject
                        )}`}
                      >
                        {item.chapterName}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold"
                          style={{
                            backgroundColor: `${meta.hex}1A`,
                            color: meta.hex,
                          }}
                        >
                          <SubjectIcon subject={item.subject} className="w-3 h-3" />
                          {item.subject}
                        </span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-slate-100 tabular-nums shrink-0">
                      {formatHoursShort(item.totalMinutes)}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* LATEST EXAM SCORECARD */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" aria-hidden="true" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  LATEST EXAM SCORECARD
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('exams', { openAddExam: true })}
                className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
              >
                Register another Scorecard →
              </button>
            </div>

            {latestExam && latestExamSummary ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-800/50">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-purple-700 dark:text-purple-300">
                      {latestExam.examType} · {formatShortDate(latestExam.date)}
                    </div>
                    <div className="text-base font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                      {latestExam.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                      {latestExamSummary.totalObtained} / {latestExamSummary.totalMax} marks
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-2xl sm:text-3xl font-extrabold text-purple-700 dark:text-purple-300 tabular-nums">
                      {latestExamSummary.percentage}%
                    </div>
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <TrendingUp className="w-3 h-3" aria-hidden="true" />
                      Score
                    </div>
                  </div>
                </div>

                {latestExam.subjectMarks.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {latestExam.subjectMarks.map((mark) => {
                      const meta = SUBJECT_META[mark.subject];
                      const pct =
                        mark.maxMarks > 0 ? Math.round((mark.obtained / mark.maxMarks) * 100) : 0;
                      return (
                        <div
                          key={mark.subject}
                          className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5"
                        >
                          <span className="text-xs font-bold truncate" style={{ color: meta.hex }}>
                            {meta.shortLabel}
                          </span>
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                            {pct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-6 text-center space-y-2">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  No exam scores recorded yet. Track full tests inside Exam Scorecard register.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('exams', { openAddExam: true })}
                  className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
                >
                  Register another Scorecard →
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ROW 7: Full-width dark AI ROADMAP ENGINE card */}
      <section className="rounded-2xl bg-slate-900 dark:bg-slate-950 border border-slate-800 p-5 sm:p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-[11px] font-extrabold uppercase tracking-wider text-teal-300">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            AI ROADMAP ENGINE
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
            Weekly Weakness Eradication Roadmap
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Build a balanced Class 10 weekly schedule across English, Science, Mathematics,
            Sanskrit, Gujarati, and Social Science — rotating all 6 subjects with extra revision
            focus on weak chapters ahead of your GSEB Board Exam.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('roadmap')}
          className="w-full md:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 shrink-0 transition-colors shadow-xs"
        >
          Open Study Roadmap →
        </button>
      </section>
    </div>
  );
};
