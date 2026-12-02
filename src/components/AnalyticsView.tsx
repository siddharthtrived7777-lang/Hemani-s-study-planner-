import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Flame,
  Pencil,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Chapter, Class10Subject, StudyEntry } from '../types';
import {
  STUDY_TYPES,
  STUDY_TYPE_DOT_COLORS,
  STUDY_TYPE_SHORT_LABELS,
  SUBJECTS,
  SUBJECT_META,
} from '../data/class10Data';
import {
  StudyAnalyticsSummary,
  addDaysIso,
  computeTodayStudyLoad,
  daysBetweenIso,
  formatMinutes,
  formatShortDate,
} from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface AnalyticsViewProps {
  analytics: StudyAnalyticsSummary;
  entries: StudyEntry[];
  chapters: Chapter[];
  examDate: string;
  todayIso: string;
  dailyGoalMinutes: number;
  weeklyTargetHours: number;
  onUpdateExamDate: (newDate: string) => void;
  onUpdateWeeklyTarget: (hours: number) => void;
  onLogWeakChapter: (subject: Class10Subject, chapterName: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  analytics,
  entries = [],
  chapters = [],
  examDate,
  todayIso,
  dailyGoalMinutes,
  weeklyTargetHours,
  onUpdateExamDate,
  onUpdateWeeklyTarget,
  onLogWeakChapter,
}) => {
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(String(weeklyTargetHours || 28));

  const todayLoad = useMemo(
    () => computeTodayStudyLoad(entries, todayIso, dailyGoalMinutes),
    [entries, todayIso, dailyGoalMinutes]
  );

  const weeklyMinutes = useMemo(() => {
    const cutoff = addDaysIso(todayIso, -6);
    return entries
      .filter((e) => e.date >= cutoff && e.date <= todayIso)
      .reduce((sum, e) => sum + e.durationMinutes, 0);
  }, [entries, todayIso]);

  const weeklyHours = Math.round((weeklyMinutes / 60) * 10) / 10;
  const weeklyPercent =
    weeklyTargetHours > 0
      ? Math.min(100, Math.round((weeklyHours / weeklyTargetHours) * 100))
      : 0;

  // Last 10 days curve
  const last10DaysCurve = useMemo(() => {
    return Array.from({ length: 10 }, (_, idx) => {
      const date = addDaysIso(todayIso, -(9 - idx));
      const mins = entries
        .filter((e) => e.date === date)
        .reduce((sum, e) => sum + e.durationMinutes, 0);
      return {
        date,
        label: formatShortDate(date),
        hours: Math.round((mins / 60) * 100) / 100,
        minutes: mins,
      };
    });
  }, [entries, todayIso]);

  // Subject balance (Hours Share across 6 subjects)
  const subjectBalanceRows = useMemo(() => {
    const totalMins = analytics.totalMinutes;
    return SUBJECTS.map((sub) => {
      const found = analytics.bySubject.find((s) => s.subject === sub);
      const mins = found?.totalMinutes ?? 0;
      const hrs = Math.round((mins / 60) * 10) / 10;
      const pct = totalMins > 0 ? Math.round((mins / totalMins) * 100) : 0;
      return { subject: sub, minutes: mins, hours: hrs, percent: pct };
    });
  }, [analytics]);

  // Last 120 days consistency heatmap (columns = weeks, rows = 7 days)
  const heatmapWeeks = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const e of entries) {
      byDate.set(e.date, (byDate.get(e.date) ?? 0) + e.durationMinutes);
    }
    const days: Array<{ date: string; minutes: number; level: number }> = [];
    for (let offset = 119; offset >= 0; offset -= 1) {
      const date = addDaysIso(todayIso, -offset);
      const mins = byDate.get(date) ?? 0;
      let level = 0;
      if (mins >= 180) level = 4;
      else if (mins >= 120) level = 3;
      else if (mins >= 60) level = 2;
      else if (mins > 0) level = 1;
      days.push({ date, minutes: mins, level });
    }
    const weeks: Array<Array<{ date: string; minutes: number; level: number }>> = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }
    return weeks;
  }, [entries, todayIso]);

  // Chapter insights: Strongest, Weakest, Most Ignored
  const chapterInsights = useMemo(() => {
    const statsMap = new Map<
      string,
      {
        chapterId: string;
        chapterName: string;
        subject: Class10Subject;
        minutes: number;
        solved: number;
        correct: number;
        lastDate: string;
        lowConfCount: number;
      }
    >();

    for (const e of entries) {
      const key = e.chapterId || `${e.subject}::${e.chapterName}`;
      const prev = statsMap.get(key) ?? {
        chapterId: e.chapterId,
        chapterName: e.chapterName,
        subject: e.subject,
        minutes: 0,
        solved: 0,
        correct: 0,
        lastDate: e.date,
        lowConfCount: 0,
      };
      prev.minutes += e.durationMinutes;
      prev.solved += e.practiceSolved;
      prev.correct += e.practiceCorrect;
      if (e.date > prev.lastDate) prev.lastDate = e.date;
      if (e.confidence === 'Low') prev.lowConfCount += 1;
      statsMap.set(key, prev);
    }

    const list = Array.from(statsMap.values()).map((item) => ({
      ...item,
      accuracy: item.solved > 0 ? Math.round((item.correct / item.solved) * 100) : null,
      daysAgo: Math.max(0, daysBetweenIso(item.lastDate, todayIso)),
    }));

    const strongest = [...list]
      .sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0) || b.minutes - a.minutes)
      .filter((x) => (x.accuracy !== null && x.accuracy >= 75) || x.minutes >= 45)
      .slice(0, 5);

    const weakest = [...list]
      .filter((x) => (x.accuracy !== null && x.accuracy < 80) || x.lowConfCount > 0)
      .sort((a, b) => (a.accuracy ?? 50) - (b.accuracy ?? 50))
      .slice(0, 5);

    const mostIgnored = [...list]
      .sort((a, b) => b.daysAgo - a.daysAgo)
      .slice(0, 5);

    return { strongest, weakest, mostIgnored };
  }, [entries, todayIso]);

  const handleSaveWeeklyTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(5, Math.min(70, Number(targetDraft) || 28));
    onUpdateWeeklyTarget(val);
    setTargetDraft(String(val));
    setEditingTarget(false);
  };

  const levelBgClass = (level: number) => {
    if (level === 4) return 'bg-teal-600 dark:bg-teal-400';
    if (level === 3) return 'bg-teal-500 dark:bg-teal-500';
    if (level === 2) return 'bg-teal-300 dark:bg-teal-700';
    if (level === 1) return 'bg-teal-100 dark:bg-teal-900/70';
    return 'bg-slate-100 dark:bg-slate-800';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      <PageHeader
        title="Analytical Insights"
        subtitle="Class 10 study effort, practice accuracy, subject balance & daily consistency across all 6 subjects."
        examDate={examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
      />

      {/* 4 TOP KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. TODAY'S STUDY */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              TODAY&apos;S STUDY
            </span>
            <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
            {todayLoad.totalHours}h
          </div>
          <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            {STUDY_TYPES.map((st) => {
              const mins = todayLoad.byStudyType[st] ?? 0;
              return (
                <div key={st} className="text-[10px] flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: STUDY_TYPE_DOT_COLORS[st] }}
                  />
                  <span className="truncate">{STUDY_TYPE_SHORT_LABELS[st]}</span>
                  <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums ml-auto">
                    {mins}m
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. PRACTICE ACCURACY */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              PRACTICE ACCURACY
            </span>
            <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <div className="my-2">
            <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {analytics.totalPracticeSolved > 0 ? `${analytics.overallAccuracy}%` : '—'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {analytics.totalPracticeCorrect} correct of {analytics.totalPracticeSolved} questions
            </p>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all"
              style={{ width: `${analytics.overallAccuracy}%` }}
            />
          </div>
        </section>

        {/* 3. WEEKLY HOURS (editable target) */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              WEEKLY HOURS
            </span>
            {!editingTarget ? (
              <button
                type="button"
                onClick={() => {
                  setTargetDraft(String(weeklyTargetHours || 28));
                  setEditingTarget(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                Target {weeklyTargetHours}h
              </button>
            ) : (
              <form onSubmit={handleSaveWeeklyTarget} className="flex items-center gap-1">
                <input
                  type="number"
                  min={5}
                  max={70}
                  value={targetDraft}
                  onChange={(e) => setTargetDraft(e.target.value)}
                  aria-label="Weekly target hours"
                  className="w-12 h-6 px-1.5 rounded border border-teal-400 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums"
                />
                <button
                  type="submit"
                  aria-label="Save weekly target"
                  className="p-1 rounded bg-teal-600 text-white"
                >
                  <Check className="w-3 h-3" />
                </button>
              </form>
            )}
          </div>
          <div className="my-2">
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {weeklyHours}h{' '}
              <span className="text-sm font-semibold text-slate-400">/ {weeklyTargetHours}h</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {weeklyPercent}% of 7-day goal completed
            </p>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all"
              style={{ width: `${weeklyPercent}%` }}
            />
          </div>
        </section>

        {/* 4. TOTAL SYLLABUS HOURS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              TOTAL SYLLABUS HOURS
            </span>
            <TrendingUp className="w-4 h-4 text-purple-600 dark:text-purple-400" aria-hidden="true" />
          </div>
          <div className="my-2">
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {analytics.totalHours}h
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              {analytics.totalSessions} sessions · {chapters.length} chapters tracked
            </p>
          </div>
          <div className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 tabular-nums">
            {analytics.overallSyllabusPercent}% overall syllabus progress
          </div>
        </section>
      </div>

      {/* CURVE + SUBJECT BALANCE */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* DAILY STUDY HOUR CURVE (Last 10 days) */}
        <section className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                DAILY STUDY HOUR CURVE
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Last 10 days focused study hours
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-[11px] font-bold">
              10-Day Trend
            </span>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={last10DaysCurve} margin={{ top: 10, right: 14, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  unit="h"
                />
                <Tooltip
                  formatter={(value) => [`${value} hrs`, 'Studied']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="hours"
                  stroke="#0d9488"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#0d9488', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* SUBJECT BALANCE (6 subjects with Hours Share) */}
        <section className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              SUBJECT BALANCE
            </h2>
            <span className="text-[11px] font-bold text-slate-400">Hours Share</span>
          </div>

          <div className="space-y-3">
            {subjectBalanceRows.map((row) => {
              const meta = SUBJECT_META[row.subject];
              return (
                <div key={row.subject} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                      <span
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: meta.hex }}
                      >
                        <SubjectIcon subject={row.subject} className="w-3.5 h-3.5" />
                      </span>
                      <span>{meta.label}</span>
                    </span>
                    <span className="flex items-center gap-2 tabular-nums">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {row.hours}h
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-extrabold text-white"
                        style={{ backgroundColor: meta.hex }}
                      >
                        {row.percent}%
                      </span>
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${row.percent}%`, backgroundColor: meta.hex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* DAILY PRACTICE CONSISTENCY HEATMAP (Last 120 Days) */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
              DAILY PRACTICE CONSISTENCY
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Last 120 days study cadence (1 column per week)
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span key={lvl} className={`w-3 h-3 rounded-xs ${levelBgClass(lvl)}`} />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1.5 min-w-max">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5">
                {week.map((day) => (
                  <div
                    key={day.date}
                    title={`${formatShortDate(day.date)}: ${formatMinutes(day.minutes)}`}
                    className={`w-3.5 h-3.5 rounded-xs ${levelBgClass(day.level)} transition-colors`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 BOTTOM INSIGHT CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* STRONGEST CHAPTERS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              STRONGEST CHAPTERS
            </h2>
          </div>
          {chapterInsights.strongest.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Log practice sessions to highlight your strongest Class 10 chapters.
            </p>
          ) : (
            <ul className="space-y-2">
              {chapterInsights.strongest.map((ch) => {
                const meta = SUBJECT_META[ch.subject];
                return (
                  <li
                    key={`${ch.subject}-${ch.chapterName}`}
                    className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-bold text-slate-900 dark:text-white truncate ${getChapterTextClass(
                          ch.subject
                        )}`}
                      >
                        {ch.chapterName}
                      </div>
                      <div className="text-[11px] font-semibold" style={{ color: meta.hex }}>
                        {ch.subject} · {formatMinutes(ch.minutes)}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-600 text-white tabular-nums shrink-0">
                      {ch.accuracy !== null ? `${ch.accuracy}%` : 'Strong'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* WEAKEST CHAPTERS (NEEDS REVIEW) */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              WEAKEST CHAPTERS (NEEDS REVIEW)
            </h2>
          </div>
          {chapterInsights.weakest.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No weak chapters flagged right now — keep practising!
            </p>
          ) : (
            <ul className="space-y-2">
              {chapterInsights.weakest.map((ch) => {
                const meta = SUBJECT_META[ch.subject];
                return (
                  <li
                    key={`${ch.subject}-${ch.chapterName}`}
                    className="p-2.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/25 border border-rose-100 dark:border-rose-900/50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-bold text-slate-900 dark:text-white truncate ${getChapterTextClass(
                          ch.subject
                        )}`}
                      >
                        {ch.chapterName}
                      </div>
                      <div className="text-[11px] font-semibold" style={{ color: meta.hex }}>
                        {ch.subject}
                        {ch.accuracy !== null ? ` · ${ch.accuracy}% acc` : ' · Low confidence'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLogWeakChapter(ch.subject, ch.chapterName)}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shrink-0"
                    >
                      Review
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* MOST IGNORED CHAPTERS */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              MOST IGNORED CHAPTERS
            </h2>
          </div>
          {chapterInsights.mostIgnored.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Once you log chapters, chapters untouched for the longest will show here.
            </p>
          ) : (
            <ul className="space-y-2">
              {chapterInsights.mostIgnored.map((ch) => {
                const meta = SUBJECT_META[ch.subject];
                return (
                  <li
                    key={`${ch.subject}-${ch.chapterName}`}
                    className="p-2.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-100 dark:border-amber-900/50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-bold text-slate-900 dark:text-white truncate ${getChapterTextClass(
                          ch.subject
                        )}`}
                      >
                        {ch.chapterName}
                      </div>
                      <div className="text-[11px] font-semibold" style={{ color: meta.hex }}>
                        {ch.subject}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 tabular-nums shrink-0">
                      {ch.daysAgo}d Ago
                    </span>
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
