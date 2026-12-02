import React, { useState } from 'react';
import { Calendar, Flame } from 'lucide-react';
import { daysBetweenIso, formatShortDate } from '../utils/studyEngine';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  examDate: string;
  todayIso: string;
  onUpdateExamDate: (newDate: string) => void;
  streakDays?: number;
  rightSlot?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  examDate,
  todayIso,
  onUpdateExamDate,
  streakDays,
  rightSlot,
}) => {
  const [editingDate, setEditingDate] = useState(false);
  const [draftDate, setDraftDate] = useState(examDate || '');

  const daysToExam = examDate ? Math.max(0, daysBetweenIso(todayIso, examDate)) : null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateExamDate(draftDate);
    setEditingDate(false);
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
      <div className="min-w-0">
        <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-teal-600 dark:text-teal-400">
          CLASS 10 STUDY PLANNER
        </div>
        <div className="flex items-center gap-2.5 flex-wrap mt-0.5">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h1>
          {streakDays !== undefined && (
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-700 border border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60 tabular-nums"
              title="Current study streak"
            >
              <Flame className="w-3.5 h-3.5 text-orange-500 fill-orange-500" aria-hidden="true" />
              {streakDays} {streakDays === 1 ? 'day' : 'days'}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        {rightSlot}
        {!editingDate ? (
          <button
            type="button"
            onClick={() => {
              setDraftDate(examDate || '');
              setEditingDate(true);
            }}
            aria-label="Edit GSEB Board Exam date"
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-400 dark:hover:border-teal-500 shadow-2xs transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            {examDate && daysToExam !== null ? (
              <span className="tabular-nums">
                {formatShortDate(examDate)} ·{' '}
                <strong className="text-teal-700 dark:text-teal-300">
                  {daysToExam} {daysToExam === 1 ? 'day' : 'days'} to exam
                </strong>
              </span>
            ) : (
              <span>Set exam date</span>
            )}
          </button>
        ) : (
          <form
            onSubmit={handleSave}
            className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-teal-400 dark:border-teal-600 rounded-full pl-3 pr-1.5 py-1 shadow-sm"
          >
            <label htmlFor="page-exam-date-input" className="sr-only">
              GSEB Board Exam Date
            </label>
            <input
              id="page-exam-date-input"
              type="date"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
              className="text-xs bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-full bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingDate(false)}
              className="px-2 py-1 rounded-full text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Cancel
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
