import React, { useState } from 'react';
import { CheckCircle2, Circle, Plus, Target, Trash2 } from 'lucide-react';
import { Class10Subject, FocusTask } from '../types';
import { SUBJECTS, SUBJECT_META } from '../data/class10Data';
import { getChapterTextClass } from './SubjectIcon';

interface TodaysFocusViewProps {
  focusTasks: FocusTask[];
  onAddFocusTask: (task: Omit<FocusTask, 'id' | 'completed'>) => void;
  onToggleFocusTask: (taskId: string) => void;
  onDeleteFocusTask: (taskId: string) => void;
  onLogForSubject: (subject: Class10Subject) => void;
}

export const TodaysFocusView: React.FC<TodaysFocusViewProps> = ({
  focusTasks,
  onAddFocusTask,
  onToggleFocusTask,
  onDeleteFocusTask,
  onLogForSubject,
}) => {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<Class10Subject>('Science');
  const [targetMinutes, setTargetMinutes] = useState('35');

  const activeTasks = focusTasks.filter((t) => !t.completed);
  const completedTasks = focusTasks.filter((t) => t.completed);

  const handleSubmit = (e: React.FormEvent) => {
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
    <div className="max-w-3xl mx-auto space-y-5 pb-8">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Today&apos;s Focus
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Plan bite-sized daily targets for Hemani — unfinished goals carry over automatically
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 tabular-nums">
          {activeTasks.length} Active · {completedTasks.length} Done
        </span>
      </div>

      {/* Add Focus Task Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3.5"
      >
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Target className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          <span>Add Daily Study Goal</span>
        </div>

        <div>
          <label htmlFor="focus-title" className="sr-only">
            Goal description
          </label>
          <input
            id="focus-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Solve 10 Quadratic Equations problems or revise દીકરી poem..."
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label
              htmlFor="focus-subject"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Subject
            </label>
            <select
              id="focus-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value as Class10Subject)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            >
              {SUBJECTS.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="focus-mins"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Target Minutes
            </label>
            <input
              id="focus-mins"
              type="number"
              min={10}
              max={180}
              value={targetMinutes}
              onChange={(e) => setTargetMinutes(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full h-11 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Goal
            </button>
          </div>
        </div>
      </form>

      {/* Active Tasks */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          ACTIVE GOALS ({activeTasks.length})
        </h2>

        {activeTasks.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
            All focus goals completed! Great job, Hemani!
          </p>
        ) : (
          <ul className="space-y-2">
            {activeTasks.map((task) => {
              const meta = SUBJECT_META[task.subject];
              return (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => onToggleFocusTask(task.id)}
                    className="flex items-start gap-3 text-left flex-1 min-w-0"
                  >
                    <Circle className="w-5 h-5 mt-0.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold text-slate-900 dark:text-white ${getChapterTextClass(
                          task.subject
                        )}`}
                      >
                        {task.title}
                      </div>
                      <div className="text-xs mt-0.5 flex items-center gap-1.5">
                        <span className="font-bold" style={{ color: meta.hex }}>
                          {task.subject}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                          {task.targetMinutes}m
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLogForSubject(task.subject)}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-bold"
                    >
                      Log
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFocusTask(task.id)}
                      aria-label={`Delete goal ${task.title}`}
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600"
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

      {/* Completed Tasks */}
      {completedTasks.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            COMPLETED ({completedTasks.length})
          </h2>
          <ul className="space-y-2">
            {completedTasks.map((task) => {
              const meta = SUBJECT_META[task.subject];
              return (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/50 dark:bg-slate-800/30"
                >
                  <button
                    type="button"
                    onClick={() => onToggleFocusTask(task.id)}
                    className="flex items-start gap-3 text-left flex-1 min-w-0"
                  >
                    <CheckCircle2
                      className="w-5 h-5 mt-0.5 text-emerald-500 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium line-through text-slate-400 dark:text-slate-500">
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-400">
                        <span style={{ color: meta.hex }}>{task.subject}</span> ·{' '}
                        {task.targetMinutes}m
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFocusTask(task.id)}
                    aria-label={`Delete completed goal ${task.title}`}
                    className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
};
