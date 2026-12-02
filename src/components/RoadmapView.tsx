import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Cpu,
  Flame,
  Loader2,
  PenSquare,
  Printer,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  Chapter,
  ChapterStatus,
  Class10Subject,
  FocusTask,
  RoadmapPlan,
  StudyEntry,
} from '../types';
import { SUBJECTS, SUBJECT_META } from '../data/class10Data';
import {
  daysBetweenIso,
  formatMinutes,
  generateAlgorithmicRoadmap,
} from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';
import { AiHelperView } from './AiHelperView';

interface RoadmapViewProps {
  chapters: Chapter[];
  chapterStatuses: Record<string, ChapterStatus>;
  entries: StudyEntry[];
  examDate: string;
  todayIso: string;
  weeklyTargetHours: number;
  suggestedWeakSubjects: Class10Subject[];
  savedRoadmap: RoadmapPlan | null;
  streak: number;
  recentSubject?: Class10Subject;
  onUpdateExamDate: (newDate: string) => void;
  onUpdateWeeklyTarget: (hours: number) => void;
  onSaveRoadmap: (plan: RoadmapPlan) => void;
  onAddBlockToFocus: (task: Omit<FocusTask, 'id' | 'completed'>) => void;
  onLogSessionFromBlock: (subject: Class10Subject, chapterId?: string) => void;
}

const VALID_SUBJECT_SET = new Set<string>(SUBJECTS);

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  chapters,
  chapterStatuses,
  entries,
  examDate,
  todayIso,
  weeklyTargetHours,
  suggestedWeakSubjects,
  savedRoadmap,
  streak,
  recentSubject,
  onUpdateExamDate,
  onUpdateWeeklyTarget,
  onSaveRoadmap,
  onLogSessionFromBlock,
}) => {
  const [subTab, setSubTab] = useState<'roadmap' | 'chat'>('roadmap');
  const [showCustomize, setShowCustomize] = useState(false);
  const [activeDayIdx, setActiveDayIdx] = useState(0);
  const [schoolHours, setSchoolHours] = useState(
    savedRoadmap?.schoolHoursNote ?? 'School: 7:30 AM – 1:30 PM'
  );
  const [draftWeeklyTarget, setDraftWeeklyTarget] = useState<number>(
    savedRoadmap?.weeklyTargetHours ?? weeklyTargetHours ?? 28
  );
  const [weakSubjects, setWeakSubjects] = useState<Class10Subject[]>(
    savedRoadmap?.weakSubjects?.length ? savedRoadmap.weakSubjects : suggestedWeakSubjects
  );
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [exitChecked, setExitChecked] = useState<Record<string, boolean>>({});

  const daysToExam = examDate ? Math.max(1, daysBetweenIso(todayIso, examDate)) : 90;
  const dailyHours = Math.max(2, Math.min(6, Math.round((draftWeeklyTarget / 7) * 2) / 2));

  // Derive Low & Medium confidence chapters from study entries
  const confidenceSummary = useMemo(() => {
    const latestByChapter = new Map<
      string,
      { chapterId: string; chapterName: string; subject: Class10Subject; confidence: 'Low' | 'Medium' | 'High' }
    >();
    const sortedAsc = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    for (const e of sortedAsc) {
      latestByChapter.set(e.chapterId || `${e.subject}::${e.chapterName}`, {
        chapterId: e.chapterId,
        chapterName: e.chapterName,
        subject: e.subject,
        confidence: e.confidence,
      });
    }
    const low = Array.from(latestByChapter.values()).filter((x) => x.confidence === 'Low');
    const medium = Array.from(latestByChapter.values()).filter((x) => x.confidence === 'Medium');
    return { low, medium };
  }, [entries]);

  const currentPlan: RoadmapPlan = useMemo(() => {
    if (savedRoadmap && savedRoadmap.days.length > 0) {
      return savedRoadmap;
    }
    return generateAlgorithmicRoadmap({
      chapters,
      chapterStatuses,
      dailyHours,
      weakSubjects,
      daysToExam,
      todayIso,
    });
  }, [savedRoadmap, chapters, chapterStatuses, dailyHours, weakSubjects, daysToExam, todayIso]);

  const totalSessionsCount = useMemo(
    () => currentPlan.days.reduce((s, d) => s + d.blocks.length, 0),
    [currentPlan]
  );
  const completedSessionsCount = useMemo(
    () =>
      currentPlan.days.reduce(
        (s, d) => s + d.blocks.filter((b) => Boolean(b.completed)).length,
        0
      ),
    [currentPlan]
  );
  const executionPct =
    totalSessionsCount > 0 ? Math.round((completedSessionsCount / totalSessionsCount) * 100) : 0;

  const activeDay = currentPlan.days[activeDayIdx] ?? currentPlan.days[0];
  const activeDayHours = activeDay
    ? Math.round((activeDay.totalMinutes / 60) * 10) / 10
    : 0;

  const toggleWeakSubject = (sub: Class10Subject) => {
    setWeakSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const handleToggleBlockDone = (dayIndex: number, blockIndex: number) => {
    const nextDays = currentPlan.days.map((d, dIdx) => {
      if (dIdx !== dayIndex) return d;
      return {
        ...d,
        blocks: d.blocks.map((b, bIdx) =>
          bIdx === blockIndex ? { ...b, completed: !b.completed } : b
        ),
      };
    });
    onSaveRoadmap({
      ...currentPlan,
      days: nextDays,
    });
  };

  const handleGenerateAlgorithmic = () => {
    setAiError(null);
    onUpdateWeeklyTarget(draftWeeklyTarget);
    const plan = generateAlgorithmicRoadmap({
      chapters,
      chapterStatuses,
      dailyHours,
      weakSubjects,
      daysToExam,
      todayIso,
    });
    onSaveRoadmap({
      ...plan,
      weeklyTargetHours: draftWeeklyTarget,
      schoolHoursNote: schoolHours,
    });
    setShowCustomize(false);
  };

  const handleGenerateAi = async () => {
    setLoadingAi(true);
    setAiError(null);
    onUpdateWeeklyTarget(draftWeeklyTarget);
    try {
      const pendingChapters = chapters
        .filter((c) => chapterStatuses[c.id] !== 'mastered')
        .slice(0, 48)
        .map((c) => ({ subject: c.subject, name: c.name, unit: c.unit }));

      const masteredCount = chapters.filter((c) => chapterStatuses[c.id] === 'mastered').length;

      const res = await fetch('/api/ai/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dailyHours,
          daysToExam,
          examDate,
          weakSubjects,
          pendingChapters,
          masteredCount,
          totalChapters: chapters.length,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate AI roadmap right now.');
      }

      const rawPlan = data.plan;
      if (!rawPlan || !Array.isArray(rawPlan.days)) {
        throw new Error('Unexpected response format from AI planner.');
      }

      const TIME_BLOCKS = ['Early Morning', 'After School', 'Evening'];
      const normalizedDays = rawPlan.days.map(
        (
          day: {
            dayLabel?: string;
            theme?: string;
            totalMinutes?: number;
            confidenceRule?: string;
            exitCriteria?: string[];
            blocks?: Array<{
              subject?: string;
              chapter?: string;
              timeBlock?: string;
              activity?: string;
              minutes?: number;
              tip?: string;
              highYieldTopics?: string[];
              practiceGoalQs?: number;
            }>;
          },
          idx: number
        ) => {
          const blocks = (Array.isArray(day.blocks) ? day.blocks : []).map((b, bIdx) => {
            const safeSubject: Class10Subject = VALID_SUBJECT_SET.has(b.subject || '')
              ? (b.subject as Class10Subject)
              : 'Science';
            const matchCh = chapters.find(
              (c) =>
                c.subject === safeSubject &&
                c.name.toLowerCase() === (b.chapter || '').toLowerCase()
            );
            return {
              id: `ai-day-${idx + 1}-blk-${bIdx + 1}`,
              subject: safeSubject,
              chapter: b.chapter || `${safeSubject} Revision`,
              chapterId: matchCh?.id,
              timeBlock: b.timeBlock || TIME_BLOCKS[bIdx % TIME_BLOCKS.length],
              activity: b.activity || 'Concept Drill',
              minutes: Math.max(20, Number(b.minutes) || 45),
              tip: b.tip || 'Focus on textbook exercises and neat board-style answers.',
              highYieldTopics:
                Array.isArray(b.highYieldTopics) && b.highYieldTopics.length > 0
                  ? b.highYieldTopics
                  : ['Core Concepts', 'Textbook Exercises'],
              practiceGoalQs: Math.max(5, Number(b.practiceGoalQs) || 15),
              completed: false,
            };
          });
          return {
            dayLabel: day.dayLabel || `Day ${idx + 1}`,
            theme: day.theme || 'Balanced Class 10 Study',
            totalMinutes:
              Number(day.totalMinutes) || blocks.reduce((sum, item) => sum + item.minutes, 0),
            confidenceRule:
              day.confidenceRule ||
              'Only upgrade confidence to High after scoring ≥85% on chapter practice questions independently.',
            exitCriteria:
              Array.isArray(day.exitCriteria) && day.exitCriteria.length > 0
                ? day.exitCriteria
                : [
                    'Complete every scheduled block for today.',
                    'Log all completed study sessions to keep Spaced Revisions fresh.',
                  ],
            blocks,
          };
        }
      );

      onSaveRoadmap({
        id: `ai-plan-${Date.now()}`,
        generatedAt: todayIso,
        source: 'ai',
        dailyHours,
        weeklyTargetHours: draftWeeklyTarget,
        schoolHoursNote: schoolHours,
        weakSubjects,
        summary: rawPlan.summary || 'Custom AI Class 10 weekly study plan for Hemani.',
        strategyTips: Array.isArray(rawPlan.strategyTips) ? rawPlan.strategyTips : [],
        days: normalizedDays,
      });
      setShowCustomize(false);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Unable to connect to the AI roadmap service.'
      );
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-10">
      <PageHeader
        title="AI Study Roadmap"
        examDate={examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
        rightSlot={
          <div
            className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-1 no-print"
            role="tablist"
            aria-label="Roadmap or AI Tutor mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'roadmap'}
              onClick={() => setSubTab('roadmap')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                subTab === 'roadmap'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Roadmap
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'chat'}
              onClick={() => setSubTab('chat')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                subTab === 'chat'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              AI Tutor
            </button>
          </div>
        }
      />

      {subTab === 'chat' ? (
        <AiHelperView
          studentName="Hemani"
          daysToExam={daysToExam}
          streak={streak}
          weakSubjects={weakSubjects}
          recentSubject={recentSubject}
        />
      ) : (
        <>
          {/* 1. DARK HERO: AI Cognitive Study Engine */}
          <section className="rounded-2xl bg-slate-900 dark:bg-slate-950 border border-slate-800 p-5 sm:p-6 text-white shadow-md space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/15 border border-teal-400/30 text-[11px] font-extrabold uppercase tracking-wider text-teal-300">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  AI Cognitive Study Engine
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                  AI-Powered Weekly Study Roadmap
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                  Balanced 7-day Class 10 board study schedule rotating all 6 subjects with extra
                  practice blocks for lower-confidence chapters.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-left">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Lowest Confidence
                  </div>
                  <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                    <span className="text-xl font-extrabold text-rose-400">
                      {confidenceSummary.low.length} Low
                    </span>
                    <span className="text-xs font-bold text-amber-300">
                      +{confidenceSummary.medium.length} Medium chapters
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCustomize((v) => !v)}
                  className="no-print min-h-[44px] px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                  Customize &amp; Regenerate
                </button>
              </div>
            </div>

            {/* Expandable Customize & Regenerate Panel */}
            {showCustomize && (
              <div className="no-print pt-4 border-t border-slate-800 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="weekly-target-range" className="font-bold text-slate-200">
                        Weekly Study Target
                      </label>
                      <span className="font-mono font-bold text-teal-300 tabular-nums">
                        {draftWeeklyTarget}h/week ({dailyHours}h/day)
                      </span>
                    </div>
                    <input
                      id="weekly-target-range"
                      type="range"
                      min={14}
                      max={42}
                      step={1}
                      value={draftWeeklyTarget}
                      onChange={(e) => setDraftWeeklyTarget(Number(e.target.value))}
                      className="w-full accent-teal-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="school-hours-input"
                      className="block text-xs font-bold text-slate-200"
                    >
                      School Hours (used for After School / Evening slots)
                    </label>
                    <input
                      id="school-hours-input"
                      type="text"
                      value={schoolHours}
                      onChange={(e) => setSchoolHours(e.target.value)}
                      placeholder="e.g. School: 7:30 AM – 1:30 PM"
                      className="w-full h-10 px-3 rounded-xl bg-slate-800 border border-slate-700 text-xs sm:text-sm text-white focus:outline-none focus:ring-2 focus:ring-teal-400"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-bold text-slate-300">
                    Prioritize Weak Subjects (extra slots):
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {SUBJECTS.map((sub) => {
                      const m = SUBJECT_META[sub];
                      const active = weakSubjects.includes(sub);
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => toggleWeakSubject(sub)}
                          style={active ? { backgroundColor: m.hex, borderColor: m.hex } : undefined}
                          className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
                            active
                              ? 'text-white'
                              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <SubjectIcon subject={sub} className="w-3.5 h-3.5" />
                          <span>{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleGenerateAlgorithmic}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2"
                  >
                    <Cpu className="w-4 h-4" aria-hidden="true" />
                    Regenerate Smart Plan
                  </button>
                  <button
                    type="button"
                    disabled={loadingAi}
                    onClick={handleGenerateAi}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    {loadingAi ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                    )}
                    {loadingAi ? 'Generating AI Plan...' : 'Personalize with AI'}
                  </button>
                </div>

                {aiError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-amber-950/60 border border-amber-700/60 text-xs text-amber-200"
                  >
                    {aiError}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. SCHEDULE CARD: COGNITIVE SCHEDULE + Print A4 + Strategy + Weak Chapter Chips + Weekly Execution Progress */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-[11px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-300">
                  COGNITIVE SCHEDULE
                </span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                  {currentPlan.weeklyTargetHours ?? draftWeeklyTarget}h/week target
                </span>
                <span className="text-xs text-slate-400">·</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {currentPlan.schoolHoursNote ?? schoolHours}
                </span>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="no-print min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print A4 Plan
              </button>
            </div>

            {/* Cognitive Sequencing Strategy Box */}
            <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50 p-4 space-y-1.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Cognitive Sequencing Strategy
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {currentPlan.summary}
              </p>
            </div>

            {/* Weak-Chapter Target Chips ("Low → High" / "Medium → High") */}
            {(confidenceSummary.low.length > 0 || confidenceSummary.medium.length > 0) && (
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Priority Confidence Upgrades
                </div>
                <div className="flex flex-wrap gap-2">
                  {[...confidenceSummary.low, ...confidenceSummary.medium]
                    .slice(0, 8)
                    .map((item) => {
                      const m = SUBJECT_META[item.subject];
                      return (
                        <span
                          key={`${item.subject}-${item.chapterName}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border"
                          style={{
                            backgroundColor: `${m.hex}14`,
                            borderColor: `${m.hex}44`,
                            color: m.hex,
                          }}
                        >
                          <SubjectIcon subject={item.subject} className="w-3 h-3" />
                          <span className={getChapterTextClass(item.subject)}>
                            {item.chapterName}
                          </span>
                          <span className="opacity-75 text-[10px]">
                            ({item.confidence} → High)
                          </span>
                        </span>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Weekly Execution Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Weekly Execution Progress
                </span>
                <span className="font-mono font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                  {completedSessionsCount} / {totalSessionsCount} sessions done ({executionPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-500 transition-all duration-300"
                  style={{ width: `${executionPct}%` }}
                />
              </div>
            </div>
          </section>

          {/* 3. DAY TABS 1 TO 7 + DAY DETAIL */}
          <section className="space-y-4">
            <div
              className="grid grid-cols-7 gap-1.5 sm:gap-2 no-print"
              role="tablist"
              aria-label="Roadmap days 1 to 7"
            >
              {currentPlan.days.map((d, idx) => {
                const active = idx === activeDayIdx;
                const doneInDay = d.blocks.filter((b) => b.completed).length;
                return (
                  <button
                    key={d.dayLabel}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveDayIdx(idx)}
                    className={`min-h-[48px] px-2 py-2 rounded-xl border text-center transition-all ${
                      active
                        ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-[11px] sm:text-xs font-extrabold">Day {idx + 1}</div>
                    <div
                      className={`text-[10px] tabular-nums ${
                        active ? 'text-teal-100' : 'text-slate-400'
                      }`}
                    >
                      {doneInDay}/{d.blocks.length}
                    </div>
                  </button>
                );
              })}
            </div>

            {activeDay && (
              <div className="space-y-4">
                {/* Day Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-teal-600 dark:text-teal-400 tabular-nums">
                      DAY {activeDayIdx + 1} OF {currentPlan.days.length} • {activeDayHours} Hours
                      Scheduled
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {activeDay.dayLabel} — {activeDay.theme}
                    </h3>
                  </div>
                </div>

                {/* Orange Confidence Rule Box */}
                <div className="rounded-xl bg-orange-50 dark:bg-orange-950/35 border border-orange-200 dark:border-orange-800/60 p-3.5 flex items-start gap-2.5">
                  <Flame
                    className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="text-xs text-orange-950 dark:text-orange-100">
                    <span className="font-extrabold uppercase tracking-wider mr-1.5">
                      Confidence Rule:
                    </span>
                    {activeDay.confidenceRule ??
                      'Only upgrade confidence to High after scoring ≥85% on chapter practice questions independently.'}
                  </div>
                </div>

                {/* TARGETED DAILY STUDY SESSIONS */}
                <div className="space-y-3">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                    TARGETED DAILY STUDY SESSIONS
                  </div>

                  {activeDay.blocks.map((block, bIdx) => {
                    const meta = SUBJECT_META[block.subject];
                    const isDone = Boolean(block.completed);
                    const matchedChapter = chapters.find(
                      (c) =>
                        c.id === block.chapterId ||
                        (c.subject === block.subject &&
                          c.name.toLowerCase() === block.chapter.toLowerCase())
                    );
                    return (
                      <article
                        key={block.id ?? `${activeDayIdx}-${bIdx}`}
                        className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 sm:p-5 shadow-2xs transition-opacity ${
                          isDone
                            ? 'border-emerald-200 dark:border-emerald-800/60 opacity-75'
                            : 'border-slate-200/80 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleBlockDone(activeDayIdx, bIdx)}
                            aria-label={`Mark ${block.chapter} session ${
                              isDone ? 'incomplete' : 'complete'
                            }`}
                            className="mt-0.5 shrink-0"
                          >
                            {isDone ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600 hover:text-teal-500" />
                            )}
                          </button>

                          <div className="flex-1 min-w-0 space-y-2.5">
                            {/* Top Meta Badges */}
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                                  {block.timeBlock ?? 'After School'}
                                </span>
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold text-white"
                                  style={{ backgroundColor: meta.hex }}
                                >
                                  <SubjectIcon subject={block.subject} className="w-3 h-3" />
                                  {meta.label}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                                  {block.activity}
                                </span>
                              </div>
                              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-slate-700 dark:text-slate-200 tabular-nums">
                                <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                {formatMinutes(block.minutes)}
                              </span>
                            </div>

                            {/* Chapter Title */}
                            <h4
                              className={`text-base font-extrabold ${
                                isDone
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-white'
                              } ${getChapterTextClass(block.subject)}`}
                            >
                              {block.chapter}
                            </h4>

                            {/* Description */}
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                              {block.tip}
                            </p>

                            {/* High Yield Chips + Practice Goal + Log Session Button */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700 dark:text-teal-400 mr-1">
                                  HIGH YIELD:
                                </span>
                                {(block.highYieldTopics ?? ['Textbook Exercises', 'Key Points']).map(
                                  (chip, cIdx) => (
                                    <span
                                      key={cIdx}
                                      className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/50 text-[11px] font-semibold text-teal-800 dark:text-teal-300"
                                    >
                                      {chip}
                                    </span>
                                  )
                                )}
                              </div>

                              <div className="flex items-center gap-2.5 ml-auto">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                                  <BookOpen className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                                  Practice Goal: {block.practiceGoalQs ?? 15} Qs
                                </span>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onLogSessionFromBlock(block.subject, matchedChapter?.id)
                                  }
                                  className="no-print min-h-[36px] px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                >
                                  <PenSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                  Log Session
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* DAY N EXIT CRITERIA & CHECKLIST */}
                <section className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    <AlertCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    DAY {activeDayIdx + 1} EXIT CRITERIA &amp; CHECKLIST
                  </div>
                  <ul className="space-y-2">
                    {(
                      activeDay.exitCriteria ?? [
                        `Finish all ${activeDay.blocks.length} planned Class 10 study sessions.`,
                        'Log completed sessions so Spaced Revisions update automatically.',
                        'Review any wrong practice questions before ending the day.',
                      ]
                    ).map((criterion, cIdx) => {
                      const key = `${activeDayIdx}-${cIdx}`;
                      const checked = Boolean(exitChecked[key]);
                      return (
                        <li key={key}>
                          <button
                            type="button"
                            onClick={() =>
                              setExitChecked((prev) => ({ ...prev, [key]: !prev[key] }))
                            }
                            className="w-full text-left flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200"
                          >
                            <span
                              className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-teal-600 border-teal-600 text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                            </span>
                            <span className={checked ? 'line-through text-slate-400' : ''}>
                              {criterion}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
