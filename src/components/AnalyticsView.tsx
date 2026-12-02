import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Plus,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Class10Subject } from '../types';
import { SUBJECT_META } from '../data/class10Data';
import { StudyAnalyticsSummary, formatMinutes } from '../utils/studyEngine';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface AnalyticsViewProps {
  analytics: StudyAnalyticsSummary;
  onLogWeakChapter: (subject: Class10Subject, chapterName: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  analytics,
  onLogWeakChapter,
}) => {
  const subjectBarData = analytics.bySubject.map((s) => ({
    name: SUBJECT_META[s.subject].shortLabel,
    fullName: s.subject,
    hours: s.totalHours,
    hex: SUBJECT_META[s.subject].hex,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Study Analytics</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Study hours, practice question accuracy, and weak chapter insights across all 6 Class 10
          subjects.
        </p>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Study Time
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {analytics.totalHours}h
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {analytics.totalSessions} sessions logged
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Practice Solved
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {analytics.totalPracticeSolved}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {analytics.totalPracticeCorrect} correct · {analytics.totalPracticeWrong} wrong
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Overall Accuracy
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {analytics.overallAccuracy}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Exercises, worksheets & MCQs
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Syllabus Mastered
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
            {analytics.overallSyllabusPercent}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {analytics.masteredTotal}/{analytics.chaptersTotal} chapters
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-1">
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            14-Day Daily Consistency
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Minutes studied each day over the last two weeks
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.dailySeries} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748b' }} interval={1} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="m" />
                <Tooltip
                  formatter={(v: unknown) => [`${v} mins`, 'Studied']}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="minutes" fill="#4F46E5" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-1">
            <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Hours by Subject
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Check balance across NCERT & GSEB subjects
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectBarData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="h" />
                <Tooltip
                  formatter={(v: unknown) => [`${v} hrs`, 'Total Study']}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="hours" radius={[8, 8, 0, 0]} isAnimationActive={false}>
                  {subjectBarData.map((item) => (
                    <Cell key={item.fullName} fill={item.hex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Subject Performance Table */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Subject-Wise Breakdown
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-semibold">Subject</th>
                <th className="py-3 px-4 font-semibold text-right">Time</th>
                <th className="py-3 px-4 font-semibold text-right">Practice Qs</th>
                <th className="py-3 px-4 font-semibold text-right">Accuracy</th>
                <th className="py-3 px-4 font-semibold text-right">Syllabus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {analytics.bySubject.map((row) => {
                const meta = SUBJECT_META[row.subject];
                return (
                  <tr
                    key={row.subject}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${meta.hex}18`, color: meta.hex }}
                        >
                          <SubjectIcon subject={row.subject} className="w-4 h-4" />
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {meta.label}
                            {meta.nativeLabel && (
                              <span className={`ml-1.5 font-normal text-slate-500 dark:text-slate-400 ${meta.scriptClass}`}>
                                {meta.nativeLabel}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {meta.board}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-800 dark:text-slate-200">
                      {formatMinutes(row.totalMinutes)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-800 dark:text-slate-200">
                      {row.practiceCorrect}/{row.practiceSolved}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 dark:text-white">
                      {row.practiceSolved > 0 ? `${row.accuracyPercent}%` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-800 dark:text-slate-200">
                      {row.masteredChapters}/{row.totalChapters} ({row.syllabusPercent}%)
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Study Types & Weak Chapters */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
            Study Type Mix
          </h2>
          {analytics.byStudyType.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Log study sessions to see your study type breakdown.
            </p>
          ) : (
            <ul className="space-y-3">
              {analytics.byStudyType.map((item) => {
                const pct =
                  analytics.totalMinutes > 0
                    ? Math.round((item.minutes / analytics.totalMinutes) * 100)
                    : 0;
                return (
                  <li key={item.studyType} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.studyType}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatMinutes(item.minutes)} · {item.sessions}{' '}
                        {item.sessions === 1 ? 'session' : 'sessions'} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-500" aria-hidden="true" />
            Chapters Needing Extra Practice
          </h2>
          {analytics.weakChapters.length === 0 ? (
            <p className="text-sm text-emerald-700 dark:text-emerald-400">
              No weak chapters flagged right now — awesome work!
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {analytics.weakChapters.map((item) => {
                const meta = SUBJECT_META[item.subject];
                return (
                  <li
                    key={`${item.subject}-${item.chapterName}`}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium text-slate-900 dark:text-white truncate ${getChapterTextClass(
                          item.subject
                        )}`}
                      >
                        {item.chapterName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span style={{ color: meta.hex }} className="font-medium">
                          {meta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.reason}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLogWeakChapter(item.subject, item.chapterName)}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Practise
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
