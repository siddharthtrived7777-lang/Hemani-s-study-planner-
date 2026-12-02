import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  ChevronDown,
  ChevronUp,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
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
import {
  Chapter,
  Class10Subject,
  ExamScorecard,
  ExamType,
  MistakeChapterRef,
  SubjectExamMark,
} from '../types';
import { SUBJECTS, SUBJECT_META, getTodayIso } from '../data/class10Data';
import { buildExamTrendData, computeExamSummary, formatShortDate } from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface ExamsViewProps {
  exams: ExamScorecard[];
  chapters: Chapter[];
  examDate: string;
  todayIso: string;
  onUpdateExamDate: (newDate: string) => void;
  onAddExam: (exam: Omit<ExamScorecard, 'id'>) => void;
  onDeleteExam: (id: string) => void;
  onScheduleChapterRevisions: (chapter: Chapter) => void;
  onLogForChapter: (subject: Class10Subject, chapterId?: string) => void;
}

const EXAM_TYPES: ExamType[] = ['Unit Test', 'Pre-Board', 'GSEB Board Exam', 'Practice Test'];

export const ExamsView: React.FC<ExamsViewProps> = ({
  exams = [],
  chapters = [],
  examDate,
  todayIso,
  onUpdateExamDate,
  onAddExam,
  onDeleteExam,
  onScheduleChapterRevisions,
  onLogForChapter,
}) => {
  const [title, setTitle] = useState('');
  const [examType, setExamType] = useState<ExamType>('Unit Test');
  const [date, setDate] = useState(getTodayIso());
  const [achievedMarks, setAchievedMarks] = useState('82');
  const [maxMarks, setMaxMarks] = useState('100');
  const [notes, setNotes] = useState('');

  // Optional 6-subject breakdown
  const [showSubjectSplit, setShowSubjectSplit] = useState(false);
  const [subjectScores, setSubjectScores] = useState<
    Record<Class10Subject, { obtained: string; maxMarks: string }>
  >({
    English: { obtained: '', maxMarks: '80' },
    Science: { obtained: '', maxMarks: '80' },
    Mathematics: { obtained: '', maxMarks: '80' },
    Sanskrit: { obtained: '', maxMarks: '80' },
    Gujarati: { obtained: '', maxMarks: '80' },
    'Social Science': { obtained: '', maxMarks: '80' },
  });

  // Flag mistake chapters
  const [mistakeSubject, setMistakeSubject] = useState<Class10Subject>('Science');
  const [mistakeChapterId, setMistakeChapterId] = useState('');
  const [flaggedMistakes, setFlaggedMistakes] = useState<MistakeChapterRef[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [scheduledNotice, setScheduledNotice] = useState<string | null>(null);

  const subjectChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.subject === mistakeSubject)
        .sort((a, b) => a.order - b.order),
    [chapters, mistakeSubject]
  );

  // Live accuracy calculation
  const liveTotals = useMemo(() => {
    if (showSubjectSplit) {
      let obt = 0;
      let max = 0;
      for (const sub of SUBJECTS) {
        const o = Number(subjectScores[sub].obtained);
        const m = Number(subjectScores[sub].maxMarks);
        if (!Number.isNaN(o) && subjectScores[sub].obtained !== '' && m > 0) {
          obt += o;
          max += m;
        }
      }
      if (max > 0) {
        return { obt, max, pct: Math.round((obt / max) * 1000) / 10 };
      }
    }
    const obt = Math.max(0, Number(achievedMarks) || 0);
    const max = Math.max(1, Number(maxMarks) || 100);
    return { obt, max, pct: Math.min(100, Math.round((obt / max) * 1000) / 10) };
  }, [achievedMarks, maxMarks, showSubjectSplit, subjectScores]);

  const handleAddMistakeChapter = () => {
    const ch = chapters.find((c) => c.id === mistakeChapterId);
    if (!ch) return;
    if (flaggedMistakes.some((m) => m.chapterId === ch.id)) return;
    setFlaggedMistakes((prev) => [
      ...prev,
      { subject: ch.subject, chapterId: ch.id, chapterName: ch.name },
    ]);
    setMistakeChapterId('');
  };

  const handleRemoveMistake = (chapterName: string) => {
    setFlaggedMistakes((prev) => prev.filter((m) => m.chapterName !== chapterName));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter an exam name (e.g. Unit Test 2, Pre-Board Maths).');
      return;
    }
    setFormError(null);

    const subjectMarks: SubjectExamMark[] = [];
    if (showSubjectSplit) {
      for (const sub of SUBJECTS) {
        const o = Number(subjectScores[sub].obtained);
        const m = Number(subjectScores[sub].maxMarks);
        if (subjectScores[sub].obtained !== '' && !Number.isNaN(o) && m > 0) {
          subjectMarks.push({ subject: sub, obtained: o, maxMarks: m });
        }
      }
    }

    onAddExam({
      title: title.trim(),
      examType,
      date,
      achievedMarks: liveTotals.obt,
      maxMarks: liveTotals.max,
      subjectMarks,
      weakChapters: flaggedMistakes.map((m) => m.chapterName),
      mistakeChapters: flaggedMistakes,
      notes: notes.trim(),
    });

    setTitle('');
    setNotes('');
    setFlaggedMistakes([]);
  };

  const sortedExams = useMemo(
    () => [...exams].sort((a, b) => b.date.localeCompare(a.date)),
    [exams]
  );

  const trendData = useMemo(() => buildExamTrendData(exams), [exams]);

  // Recommendations aggregated from all flagged mistake chapters across exams
  const recommendations = useMemo(() => {
    const map = new Map<
      string,
      {
        subject: Class10Subject;
        chapterId?: string;
        chapterName: string;
        count: number;
        lastExamTitle: string;
      }
    >();

    for (const exam of sortedExams) {
      const refs: MistakeChapterRef[] =
        exam.mistakeChapters && exam.mistakeChapters.length > 0
          ? exam.mistakeChapters
          : exam.weakChapters.map((name) => {
              const matched = chapters.find(
                (c) => c.name.toLowerCase() === name.toLowerCase()
              );
              return {
                subject: matched?.subject ?? 'Science',
                chapterId: matched?.id,
                chapterName: name,
              };
            });

      for (const ref of refs) {
        const key = `${ref.subject}::${ref.chapterName.toLowerCase()}`;
        const prev = map.get(key);
        if (prev) {
          prev.count += 1;
        } else {
          map.set(key, {
            subject: ref.subject,
            chapterId: ref.chapterId,
            chapterName: ref.chapterName,
            count: 1,
            lastExamTitle: exam.title,
          });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [sortedExams, chapters]);

  const handleTriggerRevision = (rec: {
    subject: Class10Subject;
    chapterId?: string;
    chapterName: string;
  }) => {
    const matched =
      (rec.chapterId ? chapters.find((c) => c.id === rec.chapterId) : undefined) ??
      chapters.find(
        (c) =>
          c.subject === rec.subject &&
          c.name.toLowerCase() === rec.chapterName.toLowerCase()
      ) ?? {
        id: `weak-${rec.subject}-${rec.chapterName}`,
        name: rec.chapterName,
        subject: rec.subject,
        unit: 'Exam Revision',
        board: SUBJECT_META[rec.subject].board,
        order: 99,
      };
    onScheduleChapterRevisions(matched);
    setScheduledNotice(`Spaced revision cycle scheduled for "${rec.chapterName}".`);
    window.setTimeout(() => setScheduledNotice(null), 3000);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      <PageHeader
        title="Exam Scorecard Tracker"
        subtitle="Register school unit tests, pre-boards & GSEB board exams, track score trends, and turn mistakes into revisions."
        examDate={examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
      />

      {scheduledNotice && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs sm:text-sm font-semibold shadow-sm"
        >
          {scheduledNotice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: LOG EXAM SCORE */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-orange-500" aria-hidden="true" />
              LOG EXAM SCORE
            </h2>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold tabular-nums">
              Test score accuracy: {liveTotals.pct}%
            </span>
          </div>

          {formError && (
            <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          )}

          <div>
            <label
              htmlFor="exam-name-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Exam / Test Name
            </label>
            <input
              id="exam-name-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Unit Test 2, Pre-Board Maths"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="exam-type-select"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
              >
                Exam Type
              </label>
              <select
                id="exam-type-select"
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              >
                {EXAM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="exam-date-field"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
              >
                Exam Date
              </label>
              <input
                id="exam-date-field"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="achieved-marks-input"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
              >
                Achieved Marks
              </label>
              <input
                id="achieved-marks-input"
                type="number"
                min={0}
                step="0.5"
                value={achievedMarks}
                onChange={(e) => setAchievedMarks(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="max-marks-input"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
              >
                Maximum Marks
              </label>
              <input
                id="max-marks-input"
                type="number"
                min={1}
                step="1"
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white tabular-nums"
              />
            </div>
          </div>

          {/* Optional 6-Subject Breakdown */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSubjectSplit((v) => !v)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              <span>Optional: Enter Subject-Wise Marks (All 6 Subjects)</span>
              {showSubjectSplit ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {showSubjectSplit && (
              <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white dark:bg-slate-900">
                {SUBJECTS.map((sub) => {
                  const meta = SUBJECT_META[sub];
                  return (
                    <div
                      key={sub}
                      className="p-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5"
                    >
                      <div
                        className="text-[11px] font-bold flex items-center gap-1.5"
                        style={{ color: meta.hex }}
                      >
                        <SubjectIcon subject={sub} className="w-3.5 h-3.5" />
                        <span>{meta.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          placeholder="Obt"
                          aria-label={`${sub} obtained marks`}
                          value={subjectScores[sub].obtained}
                          onChange={(e) =>
                            setSubjectScores((prev) => ({
                              ...prev,
                              [sub]: { ...prev[sub], obtained: e.target.value },
                            }))
                          }
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
                        />
                        <span className="text-slate-400 text-xs">/</span>
                        <input
                          type="number"
                          min={1}
                          placeholder="Max"
                          aria-label={`${sub} maximum marks`}
                          value={subjectScores[sub].maxMarks}
                          onChange={(e) =>
                            setSubjectScores((prev) => ({
                              ...prev,
                              [sub]: { ...prev[sub], maxMarks: e.target.value },
                            }))
                          }
                          className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Flag Mistake Chapters */}
          <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 p-3.5 space-y-2.5">
            <div className="text-xs font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
              Flag Mistake Chapters (Recommends Revisions)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="mistake-sub-select"
                  className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  1. CHOOSE SUBJECT
                </label>
                <select
                  id="mistake-sub-select"
                  value={mistakeSubject}
                  onChange={(e) => {
                    setMistakeSubject(e.target.value as Class10Subject);
                    setMistakeChapterId('');
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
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
                  htmlFor="mistake-ch-select"
                  className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  2. MATCH CHAPTER
                </label>
                <div className="flex gap-1.5">
                  <select
                    id="mistake-ch-select"
                    value={mistakeChapterId}
                    onChange={(e) => setMistakeChapterId(e.target.value)}
                    className={`flex-1 min-w-0 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 ${getChapterTextClass(
                      mistakeSubject
                    )}`}
                  >
                    <option value="">Select chapter…</option>
                    {subjectChapters.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.order}. {ch.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddMistakeChapter}
                    disabled={!mistakeChapterId}
                    aria-label="Add mistake chapter"
                    className="h-9 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {flaggedMistakes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {flaggedMistakes.map((m) => {
                  const meta = SUBJECT_META[m.subject];
                  return (
                    <span
                      key={`${m.subject}-${m.chapterName}`}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-white ${getChapterTextClass(
                        m.subject
                      )}`}
                      style={{ backgroundColor: meta.hex }}
                    >
                      <span>{m.chapterName}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveMistake(m.chapterName)}
                        aria-label={`Remove ${m.chapterName}`}
                        className="hover:opacity-80"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="exam-notes-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Reflection Notes (Optional)
            </label>
            <textarea
              id="exam-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What went well and what to revise before the next test?"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-extrabold shadow-sm transition-colors"
          >
            Save Exam Result
          </button>
        </form>

        {/* RIGHT COLUMN: EXAM SCORECARD HISTORY + RECOMMENDATIONS BASED ON MISTAKES */}
        <div className="lg:col-span-7 space-y-5">
          {/* EXAM SCORECARD HISTORY */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                EXAM SCORECARD HISTORY
              </h2>
              <span className="text-xs font-bold text-slate-400 tabular-nums">
                {exams.length} {exams.length === 1 ? 'Exam' : 'Exams'}
              </span>
            </div>

            {trendData.length >= 2 && (
              <div className="h-44 w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData} margin={{ top: 8, right: 14, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" axisLine={false} />
                    <Tooltip
                      formatter={(val) => [`${val}%`, 'Score']}
                      contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="percentage"
                      stroke="#f97316"
                      strokeWidth={3}
                      dot={{ r: 4, fill: '#f97316', strokeWidth: 2, stroke: '#fff' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {sortedExams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-6 text-center space-y-1">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  No exam scorecards logged yet.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Log your unit test or pre-board score on the left to start tracking progress.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {sortedExams.map((exam) => {
                  const summary = computeExamSummary(exam);
                  return (
                    <article
                      key={exam.id}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                              {exam.title}
                            </h3>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300">
                              {exam.examType}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {formatShortDate(exam.date)}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right tabular-nums">
                            <div className="text-lg font-extrabold text-teal-600 dark:text-teal-400 leading-none">
                              {summary.percentage}%
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                              {summary.totalObtained}/{summary.totalMax}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteExam(exam.id)}
                            aria-label={`Delete exam ${exam.title}`}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {exam.subjectMarks.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {exam.subjectMarks.map((m) => {
                            const meta = SUBJECT_META[m.subject];
                            const pct =
                              m.maxMarks > 0 ? Math.round((m.obtained / m.maxMarks) * 100) : 0;
                            return (
                              <div
                                key={m.subject}
                                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-xs"
                              >
                                <span className="font-bold truncate" style={{ color: meta.hex }}>
                                  {meta.shortLabel}
                                </span>
                                <span className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                                  {m.obtained}/{m.maxMarks} ({pct}%)
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {exam.weakChapters.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            Mistake Chapters:
                          </span>
                          {exam.weakChapters.map((w) => (
                            <span
                              key={w}
                              className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300"
                            >
                              {w}
                            </span>
                          ))}
                        </div>
                      )}

                      {exam.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 italic">
                          &ldquo;{exam.notes}&rdquo;
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* RECOMMENDATIONS BASED ON MISTAKES */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-3.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                RECOMMENDATIONS BASED ON MISTAKES
              </h2>
            </div>

            {recommendations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-5 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Flag mistake chapters when logging an exam to get instant revision &amp; practice
                  recommendations here.
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {recommendations.map((rec) => {
                  const meta = SUBJECT_META[rec.subject];
                  return (
                    <li
                      key={`${rec.subject}-${rec.chapterName}`}
                      className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: meta.hex }}
                          />
                          <span
                            className={`text-sm font-bold text-slate-900 dark:text-white truncate ${getChapterTextClass(
                              rec.subject
                            )}`}
                          >
                            {rec.chapterName}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="font-semibold" style={{ color: meta.hex }}>
                            {rec.subject}
                          </span>{' '}
                          · Flagged {rec.count}× (latest: {rec.lastExamTitle})
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTriggerRevision(rec)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          Schedule Revision
                        </button>
                        <button
                          type="button"
                          onClick={() => onLogForChapter(rec.subject, rec.chapterId)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold"
                        >
                          Log Practice
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
