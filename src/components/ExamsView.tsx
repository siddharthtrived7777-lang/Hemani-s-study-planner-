import React, { useState } from 'react';
import {
  Award,
  Plus,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Class10Subject, ExamScorecard, ExamType, SubjectExamMark } from '../types';
import { EXAM_TYPES, SUBJECTS, SUBJECT_META, getTodayIso } from '../data/class10Data';
import { buildExamTrendData, computeExamSummary, formatShortDate } from '../utils/studyEngine';
import { SubjectIcon } from './SubjectIcon';

interface ExamsViewProps {
  exams: ExamScorecard[];
  autoOpenAdd?: boolean;
  onAddExam: (exam: Omit<ExamScorecard, 'id'>) => void;
  onDeleteExam: (id: string) => void;
}

export const ExamsView: React.FC<ExamsViewProps> = ({
  exams,
  autoOpenAdd = false,
  onAddExam,
  onDeleteExam,
}) => {
  const [showForm, setShowForm] = useState(autoOpenAdd);
  const [title, setTitle] = useState('');
  const [examType, setExamType] = useState<ExamType>('Unit Test');
  const [date, setDate] = useState(getTodayIso());
  const [defaultMax, setDefaultMax] = useState('80');
  const [marks, setMarks] = useState<Record<Class10Subject, { obtained: string; max: string }>>({
    English: { obtained: '70', max: '80' },
    Science: { obtained: '68', max: '80' },
    Mathematics: { obtained: '67', max: '80' },
    Sanskrit: { obtained: '72', max: '80' },
    Gujarati: { obtained: '74', max: '80' },
    'Social Science': { obtained: '71', max: '80' },
  });
  const [weakChaptersInput, setWeakChaptersInput] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sortedDesc = [...exams].sort((a, b) => b.date.localeCompare(a.date));
  const trendData = buildExamTrendData(exams);
  const latestExam = sortedDesc[0] ?? null;
  const latestSummary = latestExam ? computeExamSummary(latestExam) : null;

  const latestSubjectBars = latestExam
    ? latestExam.subjectMarks.map((m) => ({
        subject: SUBJECT_META[m.subject].shortLabel,
        fullSubject: m.subject,
        percent: m.maxMarks > 0 ? Math.round((m.obtained / m.maxMarks) * 100) : 0,
        obtained: m.obtained,
        maxMarks: m.maxMarks,
        hex: SUBJECT_META[m.subject].hex,
      }))
    : [];

  const applyMaxToAll = (val: string) => {
    setDefaultMax(val);
    setMarks((prev) => {
      const next = { ...prev };
      for (const s of SUBJECTS) {
        next[s] = { ...prev[s], max: val };
      }
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter an exam title (e.g. Pre-Board 2 or Unit Test 3).');
      return;
    }

    const subjectMarks: SubjectExamMark[] = [];
    for (const sub of SUBJECTS) {
      const maxNum = Number(marks[sub].max) || 0;
      const obtNum = Number(marks[sub].obtained) || 0;
      if (maxNum > 0) {
        if (obtNum < 0 || obtNum > maxNum) {
          setErrorMsg(`${sub}: marks obtained (${obtNum}) must be between 0 and ${maxNum}.`);
          return;
        }
        subjectMarks.push({ subject: sub, obtained: obtNum, maxMarks: maxNum });
      }
    }

    if (subjectMarks.length === 0) {
      setErrorMsg('Please enter marks for at least one subject.');
      return;
    }

    setErrorMsg(null);
    const weakChapters = weakChaptersInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onAddExam({
      title: title.trim(),
      examType,
      date: date || getTodayIso(),
      subjectMarks,
      weakChapters,
      notes: notes.trim(),
    });

    setTitle('');
    setWeakChaptersInput('');
    setNotes('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Exam & Test Scorecard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Track school unit tests, pre-boards, and GSEB Board Exam scores across all 6 subjects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto whitespace-nowrap"
        >
          {showForm ? <X className="w-4 h-4" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
          {showForm ? 'Close Form' : 'Add Exam Score'}
        </button>
      </div>

      {/* Add Exam Scorecard Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Log School Test, Pre-Board, or Board Exam
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Quick Max Marks:</span>
              {['40', '80', '100'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => applyMaxToAll(val)}
                  className={`px-2 py-1 rounded-md font-mono font-medium border ${
                    defaultMax === val
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  /{val}
                </button>
              ))}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="exam-title"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Exam Title
              </label>
              <input
                id="exam-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Pre-Board Exam 2"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="exam-type"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Exam Type
              </label>
              <select
                id="exam-type"
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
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
                htmlFor="exam-date"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Exam Date
              </label>
              <input
                id="exam-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white tabular-nums"
              />
            </div>
          </div>

          {/* 6-Subject Marks Grid */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Marks per Subject (set Max to 0 if a subject was not in this test)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {SUBJECTS.map((sub) => {
                const m = SUBJECT_META[sub];
                return (
                  <div
                    key={sub}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold mb-2" style={{ color: m.hex }}>
                      <SubjectIcon subject={sub} className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                      {m.nativeLabel && <span className={m.scriptClass}>· {m.nativeLabel}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={200}
                        aria-label={`${sub} marks obtained`}
                        value={marks[sub].obtained}
                        onChange={(e) =>
                          setMarks((prev) => ({
                            ...prev,
                            [sub]: { ...prev[sub], obtained: e.target.value },
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white tabular-nums"
                        placeholder="Scored"
                      />
                      <span className="text-slate-400 text-xs">/</span>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        aria-label={`${sub} max marks`}
                        value={marks[sub].max}
                        onChange={(e) =>
                          setMarks((prev) => ({
                            ...prev,
                            [sub]: { ...prev[sub], max: e.target.value },
                          }))
                        }
                        className="w-20 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white tabular-nums"
                        placeholder="Max"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="exam-weak"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Weak Chapters (comma-separated)
              </label>
              <input
                id="exam-weak"
                type="text"
                value={weakChaptersInput}
                onChange={(e) => setWeakChaptersInput(e.target.value)}
                placeholder="e.g. Electricity, Triangles, Carbon and its Compounds"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="exam-notes"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Reflection / Teacher Feedback
              </label>
              <input
                id="exam-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Improved presentation in Social Science"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
            >
              Save Exam Scorecard
            </button>
          </div>
        </form>
      )}

      {/* Charts Row: Overall Percentage Trend + Latest Exam Subject Breakdown */}
      {exams.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Overall Percentage Trend
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Progress across school unit tests, pre-boards & board exams
                </p>
              </div>
              {latestSummary && (
                <div className="text-right tabular-nums">
                  <div className="font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">
                    {latestSummary.percentage}%
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Latest score</div>
                </div>
              )}
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 10, right: 20, left: -8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis
                    dataKey="label"
                    padding={{ left: 20, right: 20 }}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #334155',
                      backgroundColor: '#0f172a',
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="percentage"
                    name="Overall %"
                    stroke="#4F46E5"
                    strokeWidth={3}
                    dot={{ r: 5, fill: '#4F46E5' }}
                    activeDot={{ r: 7 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" aria-hidden="true" />
                Latest Exam by Subject
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {latestExam?.title} ({latestExam ? formatShortDate(latestExam.date) : ''})
              </p>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={latestSubjectBars} margin={{ top: 10, right: 8, left: -14, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                  <XAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                  <Tooltip
                    formatter={(value: unknown) => [`${value}%`, 'Score']}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #334155',
                      backgroundColor: '#0f172a',
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="percent" radius={[8, 8, 0, 0]} isAnimationActive={false}>
                    {latestSubjectBars.map((entry) => (
                      <Cell key={entry.fullSubject} fill={entry.hex} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* Exam History List */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Recorded Exams ({sortedDesc.length})
        </h2>

        {sortedDesc.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No exams logged yet. Add your first unit test or pre-board score above!
          </div>
        ) : (
          sortedDesc.map((exam) => {
            const summary = computeExamSummary(exam);
            return (
              <article
                key={exam.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {exam.title}
                    </h3>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <span>{exam.examType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatShortDate(exam.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {summary.totalObtained}/{summary.totalMax} marks
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right tabular-nums">
                      <span className="font-mono text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                        {summary.percentage}%
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteExam(exam.id)}
                      aria-label={`Delete exam ${exam.title}`}
                      className="min-h-[38px] min-w-[38px] rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Subject Marks Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {exam.subjectMarks.map((mark) => {
                    const meta = SUBJECT_META[mark.subject];
                    const pct =
                      mark.maxMarks > 0 ? Math.round((mark.obtained / mark.maxMarks) * 100) : 0;
                    return (
                      <div
                        key={mark.subject}
                        className={`p-3 rounded-xl border ${meta.pastelBg} ${meta.darkPastelBg} ${meta.borderClass}`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: meta.hex }}>
                          <SubjectIcon subject={mark.subject} className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{meta.label}</span>
                        </div>
                        <div className="mt-1.5 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                          {mark.obtained}/{mark.maxMarks}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums">
                          {pct}%
                        </div>
                      </div>
                    );
                  })}
                </div>

                {(exam.weakChapters.length > 0 || exam.notes) && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                    {exam.weakChapters.length > 0 && (
                      <div className="text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                          Weak chapters to revise:{' '}
                        </span>
                        {exam.weakChapters.join(' · ')}
                      </div>
                    )}
                    {exam.notes && (
                      <p className="text-slate-600 dark:text-slate-400">{exam.notes}</p>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
};
