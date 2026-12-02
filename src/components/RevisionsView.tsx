import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Chapter, Class10Subject, RevisionTask } from '../types';
import { SPACED_REVISION_INTERVALS, SUBJECTS, SUBJECT_META } from '../data/class10Data';
import { RevisionBuckets, addDaysIso, formatShortDate } from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface RevisionsViewProps {
  buckets: RevisionBuckets;
  chapters: Chapter[];
  examDate: string;
  todayIso: string;
  onUpdateExamDate: (newDate: string) => void;
  onCompleteRevision: (id: string) => void;
  onSnoozeRevision: (id: string, days: number) => void;
  onDeleteRevision: (id: string) => void;
  onScheduleChapterRevisions: (chapter: Chapter) => void;
}

type PriorityFilter = 'All' | 'High' | 'Standard' | 'Maintenance';

export const RevisionsView: React.FC<RevisionsViewProps> = ({
  buckets,
  chapters,
  examDate,
  todayIso,
  onUpdateExamDate,
  onCompleteRevision,
  onSnoozeRevision,
  onDeleteRevision,
  onScheduleChapterRevisions,
}) => {
  const [subjectFilter, setSubjectFilter] = useState<Class10Subject | 'All'>('All');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('All');
  const [analyticsWindow, setAnalyticsWindow] = useState<number>(7);
  const [showAddForm, setShowAddForm] = useState(false);
  const [pickSubject, setPickSubject] = useState<Class10Subject>('Science');

  const pickSubjectChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.subject === pickSubject)
        .sort((a, b) => a.order - b.order),
    [chapters, pickSubject]
  );
  const [pickChapterId, setPickChapterId] = useState<string>(pickSubjectChapters[0]?.id ?? '');

  const tomorrowIso = addDaysIso(todayIso, 1);
  const next7EndIso = addDaysIso(todayIso, 7);

  const getTaskPriority = (task: RevisionTask): 'High' | 'Standard' | 'Maintenance' => {
    if (task.priority) return task.priority;
    if (task.dueDate < todayIso || task.intervalDays <= 1) return 'High';
    if (task.intervalDays >= 14) return 'Maintenance';
    return 'Standard';
  };

  const applyFilters = (list: RevisionTask[]) =>
    list.filter((r) => {
      if (subjectFilter !== 'All' && r.subject !== subjectFilter) return false;
      if (priorityFilter !== 'All' && getTaskPriority(r) !== priorityFilter) return false;
      return true;
    });

  const overdueList = useMemo(() => applyFilters(buckets.overdue), [buckets.overdue, subjectFilter, priorityFilter]);
  const todayList = useMemo(() => applyFilters(buckets.dueToday), [buckets.dueToday, subjectFilter, priorityFilter]);
  const tomorrowList = useMemo(
    () => applyFilters(buckets.upcoming.filter((r) => r.dueDate === tomorrowIso)),
    [buckets.upcoming, tomorrowIso, subjectFilter, priorityFilter]
  );
  const next7List = useMemo(
    () =>
      applyFilters(
        buckets.upcoming.filter((r) => r.dueDate > tomorrowIso && r.dueDate <= next7EndIso)
      ),
    [buckets.upcoming, tomorrowIso, next7EndIso, subjectFilter, priorityFilter]
  );

  // Spaced Repetition Cognitive Analytics for selected window (1, 3, 5, 7, 14, 21, 30 days)
  const cognitiveStats = useMemo(() => {
    const windowCutoff = addDaysIso(todayIso, -(analyticsWindow - 1));
    const windowEnd = addDaysIso(todayIso, analyticsWindow);
    const allPending = [...buckets.overdue, ...buckets.dueToday, ...buckets.upcoming];
    const loadInWindow = allPending.filter(
      (r) => r.dueDate <= windowEnd
    ).length;

    const completedInWindow = buckets.completed.filter((r) => {
      const doneDate = r.completedDate || r.dueDate;
      return doneDate >= windowCutoff && doneDate <= todayIso;
    });

    const accValues = completedInWindow
      .map((r) => r.recallAccuracy ?? 88)
      .filter((n) => !Number.isNaN(n));
    const avgRecall =
      accValues.length > 0
        ? Math.round(accValues.reduce((a, b) => a + b, 0) / accValues.length)
        : 0;

    const retentionCategory =
      avgRecall >= 95
        ? 'Excellent (≥95%)'
        : avgRecall >= 80
        ? 'Strong (80–95%)'
        : avgRecall > 0
        ? 'Needs Reinforcement (<80%)'
        : 'Awaiting Completions';

    const bySubject = SUBJECTS.map((sub) => ({
      subject: sub,
      count: allPending.filter((r) => r.subject === sub).length,
    }));

    return {
      loadInWindow,
      completedInWindow,
      avgRecall,
      retentionCategory,
      bySubject,
    };
  }, [buckets, analyticsWindow, todayIso]);

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ch =
      pickSubjectChapters.find((c) => c.id === pickChapterId) ?? pickSubjectChapters[0];
    if (!ch) return;
    onScheduleChapterRevisions(ch);
    setShowAddForm(false);
  };

  const renderAgendaRow = (task: RevisionTask) => {
    const meta = SUBJECT_META[task.subject];
    const prio = getTaskPriority(task);
    return (
      <li
        key={task.id}
        className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white"
            style={{ backgroundColor: meta.hex }}
          >
            <SubjectIcon subject={task.subject} className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div
              className={`text-sm font-bold text-slate-900 dark:text-white ${getChapterTextClass(
                task.subject
              )}`}
            >
              {task.chapterName}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-bold" style={{ color: meta.hex }}>
                {meta.label}
              </span>
              <span>·</span>
              <span>Day {task.intervalDays}</span>
              <span>·</span>
              <span className="tabular-nums">Due {formatShortDate(task.dueDate)}</span>
              <span>·</span>
              <span
                className={
                  prio === 'High'
                    ? 'text-rose-600 dark:text-rose-400 font-bold'
                    : 'font-semibold text-slate-600 dark:text-slate-300'
                }
              >
                {prio}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pl-10 sm:pl-0 shrink-0">
          <button
            type="button"
            onClick={() => onCompleteRevision(task.id)}
            className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            Mark Revised
          </button>
          <button
            type="button"
            onClick={() => onSnoozeRevision(task.id, 1)}
            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            +1d
          </button>
          <button
            type="button"
            onClick={() => onDeleteRevision(task.id)}
            aria-label={`Remove revision ${task.chapterName}`}
            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      <PageHeader
        title="Revisions"
        examDate={examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
        rightSlot={
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Schedule Chapter
          </button>
        }
      />

      {/* Quick Schedule Form */}
      {showAddForm && (
        <form
          onSubmit={handleScheduleSubmit}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
        >
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            Start a 7-step Spaced Revision cycle (1, 3, 5, 7, 14, 21, 30 days)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={pickSubject}
              aria-label="Choose subject"
              onChange={(e) => {
                const s = e.target.value as Class10Subject;
                setPickSubject(s);
                const first = chapters
                  .filter((c) => c.subject === s)
                  .sort((a, b) => a.order - b.order)[0];
                setPickChapterId(first?.id ?? '');
              }}
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={pickChapterId}
              aria-label="Choose chapter"
              onChange={(e) => setPickChapterId(e.target.value)}
              className={`sm:col-span-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white ${getChapterTextClass(
                pickSubject
              )}`}
            >
              {pickSubjectChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.order}. {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
            >
              Schedule Cycle
            </button>
          </div>
        </form>
      )}

      {/* Intelligent Revision Spaced-Repetition System Banner + 3 Info Cards */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Intelligent Revision Spaced-Repetition System
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-xs font-bold text-teal-700 dark:text-teal-300">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Active Cognitive Scheduling
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl p-3.5 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 space-y-1">
            <div className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
              Excellent Accuracy (≥95%)
            </div>
            <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80">
              Strong long-term retention — safely delays next revision intervals so you save time for
              harder Class 10 topics.
            </p>
          </div>

          <div className="rounded-xl p-3.5 bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/50 space-y-1">
            <div className="text-xs font-extrabold text-blue-800 dark:text-blue-300">
              Typical Accuracy (80–95%)
            </div>
            <p className="text-xs text-blue-900/80 dark:text-blue-200/80">
              Follows the proven spaced intervals: 1, 3, 5, 7, 14, 21, 30 days after each logged
              study session.
            </p>
          </div>

          <div className="rounded-xl p-3.5 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/50 space-y-1">
            <div className="text-xs font-extrabold text-rose-800 dark:text-rose-300">
              Concept Weakness (&lt;80%)
            </div>
            <p className="text-xs text-rose-900/80 dark:text-rose-200/80">
              Brings reviews forward automatically so tricky formulas, grammar rules, or dates get
              extra reinforcement.
            </p>
          </div>
        </div>
      </section>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={subjectFilter}
          aria-label="Filter revisions by subject"
          onChange={(e) => setSubjectFilter(e.target.value as Class10Subject | 'All')}
          className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100"
        >
          <option value="All">All Subjects</option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          aria-label="Filter revisions by priority"
          onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
          className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100"
        >
          <option value="All">All Priorities</option>
          <option value="High">High Priority</option>
          <option value="Standard">Standard</option>
          <option value="Maintenance">Maintenance</option>
        </select>
      </div>

      {/* 4 Agenda Cards Grid: OVERDUE REVISIONS, TOMORROW'S AGENDA, TODAY'S ACTIVE REVISIONS, NEXT 7 DAYS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* OVERDUE REVISIONS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/60 p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              OVERDUE REVISIONS
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 tabular-nums">
              {overdueList.length}
            </span>
          </div>
          {overdueList.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-5 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Zero overdue revisions! You&apos;re completely caught up.
            </p>
          ) : (
            <ul className="space-y-2">{overdueList.map(renderAgendaRow)}</ul>
          )}
        </section>

        {/* TOMORROW'S AGENDA */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
              <Calendar className="w-4 h-4" aria-hidden="true" />
              TOMORROW&apos;S AGENDA
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 tabular-nums">
              {tomorrowList.length}
            </span>
          </div>
          {tomorrowList.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-5 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              No revisions scheduled for tomorrow yet.
            </p>
          ) : (
            <ul className="space-y-2">{tomorrowList.map(renderAgendaRow)}</ul>
          )}
        </section>

        {/* TODAY'S ACTIVE REVISIONS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-teal-200/80 dark:border-teal-900/60 p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
              <Clock3 className="w-4 h-4" aria-hidden="true" />
              TODAY&apos;S ACTIVE REVISIONS
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 tabular-nums">
              {todayList.length}
            </span>
          </div>
          {todayList.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-5 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              All active revisions for today are complete!
            </p>
          ) : (
            <ul className="space-y-2">{todayList.map(renderAgendaRow)}</ul>
          )}
        </section>

        {/* NEXT 7 DAYS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" aria-hidden="true" />
              NEXT 7 DAYS
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 tabular-nums">
              {next7List.length}
            </span>
          </div>
          {next7List.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-5 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              No additional revisions queued in the next 7 days.
            </p>
          ) : (
            <ul className="space-y-2">{next7List.map(renderAgendaRow)}</ul>
          )}
        </section>
      </div>

      {/* SPACED REPETITION COGNITIVE ANALYTICS */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Spaced Repetition Cognitive Analytics
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Inspect revision workload, recall accuracy, and subject distribution across intervals
            </p>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {SPACED_REVISION_INTERVALS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setAnalyticsWindow(d)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                  analyticsWindow === d
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
        </div>

        {/* 3 Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Revision Load ({analyticsWindow}d)
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
              {cognitiveStats.loadInWindow}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Avg Recall Accuracy
            </div>
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {cognitiveStats.avgRecall > 0 ? `${cognitiveStats.avgRecall}%` : '—'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Retention Category
            </div>
            <div className="text-sm font-extrabold text-indigo-700 dark:text-indigo-300 mt-2">
              {cognitiveStats.retentionCategory}
            </div>
          </div>
        </div>

        {/* 6-Subject Pending Distribution + Recent Completions Timeline */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Subject Distribution (6 Subjects)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {cognitiveStats.bySubject.map((item) => {
                const m = SUBJECT_META[item.subject];
                return (
                  <div
                    key={item.subject}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-bold truncate" style={{ color: m.hex }}>
                      {m.label}
                    </span>
                    <span className="font-mono text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {item.count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Completions Timeline ({cognitiveStats.completedInWindow.length})
            </div>
            {cognitiveStats.completedInWindow.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 p-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                No completed revisions inside the last {analyticsWindow} days yet.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-36 overflow-y-auto">
                {cognitiveStats.completedInWindow.slice(0, 6).map((rev) => {
                  const m = SUBJECT_META[rev.subject];
                  return (
                    <li
                      key={rev.id}
                      className="px-3 py-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/50 flex items-center justify-between gap-2 text-xs"
                    >
                      <span
                        className={`font-semibold text-slate-800 dark:text-slate-100 truncate ${getChapterTextClass(
                          rev.subject
                        )}`}
                      >
                        {rev.chapterName}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums" style={{ color: m.hex }}>
                        {formatShortDate(rev.completedDate || rev.dueDate)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
