import React, { useMemo, useState } from 'react';
import { Eye, FolderCog, Search } from 'lucide-react';
import {
  Chapter,
  ChapterStatus,
  Class10Subject,
  RevisionTask,
  StudyEntry,
} from '../types';
import { SUBJECTS, SUBJECT_META } from '../data/class10Data';
import { formatShortDate } from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface SyllabusViewProps {
  chapters: Chapter[];
  chapterStatuses: Record<string, ChapterStatus>;
  entries: StudyEntry[];
  revisions: RevisionTask[];
  examDate: string;
  todayIso: string;
  selectedSubject: Class10Subject | 'All';
  onUpdateExamDate: (newDate: string) => void;
  onSelectSubject: (subject: Class10Subject | 'All') => void;
  onCycleStatus: (chapterId: string) => void;
  onLogChapter: (chapter: Chapter) => void;
  onOpenManageChapters: (subject?: Class10Subject) => void;
}

type TrackerStage = 'not_started' | 'studying' | 'in_revision' | 'mastered';

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  chapters = [],
  chapterStatuses = {},
  entries = [],
  revisions = [],
  examDate,
  todayIso,
  selectedSubject,
  onUpdateExamDate,
  onSelectSubject,
  onCycleStatus,
  onLogChapter,
  onOpenManageChapters,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TrackerStage>('all');

  // Precompute per-chapter metrics from entries & revisions
  const chapterMetrics = useMemo(() => {
    const map = new Map<
      string,
      {
        totalMinutes: number;
        solved: number;
        correct: number;
        lastStudied: string | null;
        completedRevs: number;
        pendingRevs: number;
        nextRevisionDate: string | null;
        stage: TrackerStage;
      }
    >();

    for (const ch of chapters) {
      map.set(ch.id, {
        totalMinutes: 0,
        solved: 0,
        correct: 0,
        lastStudied: null,
        completedRevs: 0,
        pendingRevs: 0,
        nextRevisionDate: null,
        stage: 'not_started',
      });
    }

    for (const e of entries) {
      const m = map.get(e.chapterId);
      if (!m) continue;
      m.totalMinutes += e.durationMinutes;
      m.solved += e.practiceSolved;
      m.correct += e.practiceCorrect;
      if (!m.lastStudied || e.date > m.lastStudied) {
        m.lastStudied = e.date;
      }
    }

    for (const r of revisions) {
      const m = map.get(r.chapterId);
      if (!m) continue;
      if (r.completed) {
        m.completedRevs += 1;
      } else {
        m.pendingRevs += 1;
        if (!m.nextRevisionDate || r.dueDate < m.nextRevisionDate) {
          m.nextRevisionDate = r.dueDate;
        }
      }
    }

    for (const ch of chapters) {
      const m = map.get(ch.id)!;
      const explicit = chapterStatuses[ch.id] ?? 'not_started';
      if (explicit === 'mastered' || m.completedRevs >= 7) {
        m.stage = 'mastered';
      } else if (m.pendingRevs > 0 || m.completedRevs > 0) {
        m.stage = 'in_revision';
      } else if (explicit === 'in_progress' || m.totalMinutes > 0) {
        m.stage = 'studying';
      } else {
        m.stage = 'not_started';
      }
    }

    return map;
  }, [chapters, chapterStatuses, entries, revisions]);

  // Overall progress counts (filtered by selectedSubject if chosen)
  const scopedChapters = useMemo(
    () =>
      selectedSubject === 'All'
        ? chapters
        : chapters.filter((c) => c.subject === selectedSubject),
    [chapters, selectedSubject]
  );

  const stageCounts = useMemo(() => {
    let notStarted = 0;
    let studying = 0;
    let inRevision = 0;
    let mastered = 0;
    for (const ch of scopedChapters) {
      const st = chapterMetrics.get(ch.id)?.stage ?? 'not_started';
      if (st === 'mastered') mastered += 1;
      else if (st === 'in_revision') inRevision += 1;
      else if (st === 'studying') studying += 1;
      else notStarted += 1;
    }
    const total = scopedChapters.length;
    const coveredPct = total > 0 ? Math.round(((total - notStarted) / total) * 100) : 0;
    const masteredPct = total > 0 ? Math.round((mastered / total) * 100) : 0;
    return { notStarted, studying, inRevision, mastered, total, coveredPct, masteredPct };
  }, [scopedChapters, chapterMetrics]);

  // Alphabetical rows for all 118 chapters (filtered)
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chapters
      .filter((ch) => {
        if (selectedSubject !== 'All' && ch.subject !== selectedSubject) return false;
        const m = chapterMetrics.get(ch.id);
        if (statusFilter !== 'all' && m?.stage !== statusFilter) return false;
        if (!q) return true;
        return (
          ch.name.toLowerCase().includes(q) ||
          ch.subject.toLowerCase().includes(q) ||
          ch.unit.toLowerCase().includes(q) ||
          ch.board.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [chapters, chapterMetrics, selectedSubject, statusFilter, searchQuery]);

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      <PageHeader
        title="Syllabus Tracker"
        subtitle="Track all 118 NCERT & GSEB Class 10 chapters across 6 subjects, study hours, practice accuracy & revision cycles"
        examDate={examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
        rightSlot={
          <button
            type="button"
            onClick={() =>
              onOpenManageChapters(selectedSubject === 'All' ? 'Science' : selectedSubject)
            }
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <FolderCog className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            Manage Chapters
          </button>
        }
      />

      {/* Progress Card: Syllabus Covered % + Chapters Mastered (Rev 7 Done) % + 4 Tiles */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                Syllabus Covered
              </span>
              <span className="font-mono font-extrabold text-teal-600 dark:text-teal-400 tabular-nums">
                {stageCounts.coveredPct}% ({stageCounts.total - stageCounts.notStarted}/
                {stageCounts.total})
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-teal-500 transition-all duration-300"
                style={{ width: `${stageCounts.coveredPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                Chapters Mastered (Rev 7 Done)
              </span>
              <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {stageCounts.masteredPct}% ({stageCounts.mastered}/{stageCounts.total})
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${stageCounts.masteredPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Not Started
            </div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {stageCounts.notStarted}
            </div>
          </div>

          <div className="rounded-xl p-3 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50">
            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">Studying</div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {stageCounts.studying}
            </div>
          </div>

          <div className="rounded-xl p-3 bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50">
            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              In Revision
            </div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {stageCounts.inRevision}
            </div>
          </div>

          <div className="rounded-xl p-3 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              Mastered
            </div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {stageCounts.mastered}
            </div>
          </div>
        </div>
      </section>

      {/* Search + Subject Dropdown + Status Dropdown */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search chapters (English, ગુજરાતી, संस्कृतम्)..."
            aria-label="Search syllabus chapters"
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={selectedSubject}
            aria-label="Filter syllabus by subject"
            onChange={(e) => onSelectSubject(e.target.value as Class10Subject | 'All')}
            className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-800 dark:text-slate-100"
          >
            <option value="All">All Subjects ({chapters.length})</option>
            {SUBJECTS.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={statusFilter}
            aria-label="Filter syllabus by status"
            onChange={(e) => setStatusFilter(e.target.value as 'all' | TrackerStage)}
            className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Statuses</option>
            <option value="not_started">Not Started</option>
            <option value="studying">Studying</option>
            <option value="in_revision">In Revision</option>
            <option value="mastered">Mastered</option>
          </select>
        </div>
      </div>

      {/* Syllabus Table (horizontally scrollable inside card on mobile) */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3.5 px-4">Chapter &amp; Subject</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-3 text-right">Study Hours</th>
                <th className="py-3.5 px-3 text-right">Questions Solved</th>
                <th className="py-3.5 px-3 text-right">Practice Accuracy</th>
                <th className="py-3.5 px-3">Last Studied</th>
                <th className="py-3.5 px-3">Next Revision</th>
                <th className="py-3.5 px-3 text-center">Focus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 px-4 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No chapters matched your filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((ch) => {
                  const meta = SUBJECT_META[ch.subject];
                  const m = chapterMetrics.get(ch.id)!;
                  const hrs = Math.round((m.totalMinutes / 60) * 10) / 10;
                  const acc = m.solved > 0 ? Math.round((m.correct / m.solved) * 100) : null;

                  let statusLabel = 'Not Started';
                  let statusClass =
                    'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
                  if (m.stage === 'mastered') {
                    statusLabel = 'Mastered';
                    statusClass =
                      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
                  } else if (m.stage === 'in_revision') {
                    statusLabel = `Revision ${Math.min(7, m.completedRevs + 1)}`;
                    statusClass =
                      'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300';
                  } else if (m.stage === 'studying') {
                    statusLabel = 'Studying';
                    statusClass =
                      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
                  }

                  return (
                    <tr
                      key={ch.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3 px-4 max-w-[300px]">
                        <div
                          className={`font-semibold text-slate-900 dark:text-white ${getChapterTextClass(
                            ch.subject
                          )}`}
                        >
                          {ch.name}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold"
                            style={{
                              backgroundColor: `${meta.hex}18`,
                              color: meta.hex,
                            }}
                          >
                            <SubjectIcon subject={ch.subject} className="w-3 h-3" />
                            {meta.label}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {ch.unit} · {ch.board}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => onCycleStatus(ch.id)}
                          title="Tap to cycle chapter status"
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-opacity hover:opacity-85 ${statusClass}`}
                        >
                          {statusLabel}
                        </button>
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                        {hrs > 0 ? `${hrs}h` : '—'}
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 dark:text-slate-300">
                        {m.solved > 0 ? m.solved : '—'}
                      </td>

                      <td className="py-3 px-3 text-right font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {acc !== null ? `${acc}%` : '—'}
                      </td>

                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {m.lastStudied ? formatShortDate(m.lastStudied) : '—'}
                      </td>

                      <td className="py-3 px-3 text-xs font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        {m.nextRevisionDate ? formatShortDate(m.nextRevisionDate) : '—'}
                      </td>

                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onLogChapter(ch)}
                          aria-label={`Focus and log session for ${ch.name}`}
                          className="min-h-[34px] min-w-[34px] rounded-lg inline-flex items-center justify-center text-slate-500 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors"
                        >
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
