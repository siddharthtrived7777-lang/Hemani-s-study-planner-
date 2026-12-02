import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  Plus,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Class10Subject, FocusTask, StudyEntry } from '../types';
import { SUBJECTS, SUBJECT_META } from '../data/class10Data';
import { addDaysIso, formatMinutes } from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { getChapterTextClass } from './SubjectIcon';

interface TodaysFocusViewProps {
  focusTasks: FocusTask[];
  entries: StudyEntry[];
  examDate: string;
  todayIso: string;
  onUpdateExamDate: (newDate: string) => void;
  onAddFocusTask: (task: Omit<FocusTask, 'id' | 'completed'>) => void;
  onToggleFocusTask: (taskId: string) => void;
  onDeleteFocusTask: (taskId: string) => void;
  onLogForSubject: (subject: Class10Subject) => void;
}

export const TodaysFocusView: React.FC<TodaysFocusViewProps> = ({
  focusTasks = [],
  entries = [],
  examDate,
  todayIso,
  onUpdateExamDate,
  onAddFocusTask,
  onToggleFocusTask,
  onDeleteFocusTask,
  onLogForSubject,
}) => {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Class10Subject>('Mathematics');
  const [targetMinutes, setTargetMinutes] = useState('40');

  const matrix = useMemo(() => {
    const cutoff = addDaysIso(todayIso, -6);
    const weekEntries = entries.filter((e) => e.date >= cutoff && e.date <= todayIso);
    const totalMinutes = weekEntries.reduce((s, e) => s + e.durationMinutes, 0);

    const rows = SUBJECTS.map((sub) => {
      const subEntries = weekEntries.filter((e) => e.subject === sub);
      const mins = subEntries.reduce((s, e) => s + e.durationMinutes, 0);
      const hours = Math.round((mins / 60) * 10) / 10;
      const share = totalMinutes > 0 ? Math.round((mins / totalMinutes) * 100) : 0;
      return {
        subject: sub,
        minutes: mins,
        hours,
        sessions: subEntries.length,
        share,
      };
    });

    const zeroSubjects = rows.filter((r) => r.minutes === 0).map((r) => r.subject);
    const maxShare = rows.reduce((m, r) => Math.max(m, r.share), 0);
    const isBalanced =
      totalMinutes === 0 || (zeroSubjects.length === 0 && maxShare <= 36);

    return {
      totalMinutes,
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      rows,
      zeroSubjects,
      isBalanced,
    };
  }, [entries, todayIso]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddFocusTask({
      title: title.trim(),
      subject,
      targetMinutes: Math.max(10, Number(targetMinutes) || 30),
    });
    setTitle('');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      <PageHeader
        title="Today's Focus"
        examDate={examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
      />

      {/* DARK HERO CARD: Syllabus Balance Engine / Subject Equilibrium Monitor */}
      <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white p-5 sm:p-6 shadow-md border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-[11px] font-extrabold uppercase tracking-wider">
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              Syllabus Balance Engine
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Subject Equilibrium Monitor
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Tracks your rolling 7-day study balance across all 6 Class 10 board subjects —
              English, Science, Mathematics, Sanskrit, Gujarati, and Social Science — so no subject
              falls behind before exams.
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 border border-white/15 px-5 py-4 min-w-[190px] text-center shrink-0">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-teal-300">
              7-DAY STUDY EFFORT
            </div>
            <div className="text-3xl font-extrabold text-white mt-1 tabular-nums">
              {matrix.totalHours}h
            </div>
            <div className="text-xs text-slate-300 mt-0.5 tabular-nums">
              {formatMinutes(matrix.totalMinutes)} logged
            </div>
          </div>
        </div>
      </section>

      {/* PREP STATUS CARD */}
      <section
        className={`rounded-2xl p-4 sm:p-5 border shadow-2xs flex items-start gap-3 ${
          matrix.isBalanced
            ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
            : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60'
        }`}
      >
        {matrix.isBalanced ? (
          <CheckCircle2
            className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
        ) : (
          <AlertTriangle
            className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
        )}
        <div className="space-y-0.5">
          <div
            className={`text-[11px] font-extrabold uppercase tracking-wider ${
              matrix.isBalanced
                ? 'text-emerald-800 dark:text-emerald-300'
                : 'text-amber-800 dark:text-amber-300'
            }`}
          >
            PREP STATUS
          </div>
          <p
            className={`text-sm font-bold ${
              matrix.isBalanced
                ? 'text-emerald-950 dark:text-emerald-100'
                : 'text-amber-950 dark:text-amber-100'
            }`}
          >
            {matrix.isBalanced
              ? 'Balanced week so far — keep it up.'
              : `Attention needed: ${matrix.zeroSubjects.slice(0, 3).join(', ')} ${
                  matrix.zeroSubjects.length === 1 ? 'has' : 'have'
                } 0 hours logged in the last 7 days.`}
          </p>
        </div>
      </section>

      {/* 7-DAY ACTIVITY MATRIX (6 Cards: 2x3 mobile, 3 cols tablet/desktop) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            7-DAY ACTIVITY MATRIX
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">All 6 Subjects</span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
          {matrix.rows.map((row) => {
            const meta = SUBJECT_META[row.subject];
            return (
              <div
                key={row.subject}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-xl text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs ${
                        meta.scriptClass ?? ''
                      }`}
                      style={{ backgroundColor: meta.hex }}
                    >
                      {meta.letterBadge}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {meta.label}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-400">{meta.board}</div>
                    </div>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-extrabold text-white tabular-nums shrink-0"
                    style={{ backgroundColor: meta.hex }}
                  >
                    {row.share}%
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between tabular-nums">
                    <span className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {row.hours}h
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {row.sessions} {row.sessions === 1 ? 'session' : 'sessions'}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, row.share)}%`, backgroundColor: meta.hex }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onLogForSubject(row.subject)}
                  className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  + Log {meta.shortLabel}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* TODAY'S CUSTOM FOCUS GOALS */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            TODAY&apos;S FOCUS GOALS
          </h2>
          <span className="text-xs font-bold text-slate-400 tabular-nums">
            {focusTasks.filter((t) => !t.completed).length} Active
          </span>
        </div>

        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add a goal for today (e.g. Solve 10 Trigonometry proofs)…"
            aria-label="New focus goal title"
            className="sm:col-span-6 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
          />
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value as Class10Subject)}
            aria-label="Focus goal subject"
            className="sm:col-span-3 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            {SUBJECTS.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
          <div className="sm:col-span-3 flex gap-2">
            <input
              type="number"
              min={10}
              max={240}
              step={5}
              value={targetMinutes}
              onChange={(e) => setTargetMinutes(e.target.value)}
              aria-label="Target minutes"
              className="w-20 h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white tabular-nums"
            />
            <button
              type="submit"
              className="flex-1 h-10 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add
            </button>
          </div>
        </form>

        {focusTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-6 text-center">
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              No focus goals added for today yet. Add one above to track it on your Dashboard too!
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {focusTasks.map((task) => {
              const meta = SUBJECT_META[task.subject];
              return (
                <li
                  key={task.id}
                  className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold ${
                          task.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-900 dark:text-white'
                        } ${getChapterTextClass(task.subject)}`}
                      >
                        {task.title}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5 mt-0.5">
                        <span className="font-bold" style={{ color: meta.hex }}>
                          {task.subject}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {task.targetMinutes} mins
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFocusTask(task.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                        task.completed
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <Check className="w-3 h-3" aria-hidden="true" />
                      {task.completed ? 'Done ✓' : 'Done'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFocusTask(task.id)}
                      aria-label={`Delete focus goal ${task.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
