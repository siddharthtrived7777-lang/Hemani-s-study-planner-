import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Clock, Plus, Search } from 'lucide-react';
import { Chapter, ChapterStatus, Class10Subject, RevisionTask, StudyEntry } from '../types';
import { SUBJECTS, SUBJECT_META } from '../data/class10Data';
import { formatMinutes } from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface SearchChapterViewProps {
  chapters: Chapter[];
  chapterStatuses: Record<string, ChapterStatus>;
  entries: StudyEntry[];
  revisions: RevisionTask[];
  examDate: string;
  todayIso: string;
  onUpdateExamDate: (newDate: string) => void;
  onCycleStatus: (chapterId: string) => void;
  onLogForChapter: (subject: Class10Subject, chapterId: string) => void;
}

export const SearchChapterView: React.FC<SearchChapterViewProps> = ({
  chapters,
  chapterStatuses,
  entries,
  revisions,
  examDate,
  todayIso,
  onUpdateExamDate,
  onCycleStatus,
  onLogForChapter,
}) => {
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<'All' | Class10Subject>('All');

  const statsByChapter = useMemo(() => {
    const map = new Map<string, { minutes: number; sessions: number; pendingRevs: number }>();
    for (const e of entries) {
      const prev = map.get(e.chapterId) ?? { minutes: 0, sessions: 0, pendingRevs: 0 };
      prev.minutes += e.durationMinutes;
      prev.sessions += 1;
      map.set(e.chapterId, prev);
    }
    for (const r of revisions) {
      if (!r.completed) {
        const prev = map.get(r.chapterId) ?? { minutes: 0, sessions: 0, pendingRevs: 0 };
        prev.pendingRevs += 1;
        map.set(r.chapterId, prev);
      }
    }
    return map;
  }, [entries, revisions]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chapters
      .filter((c) => {
        if (subjectFilter !== 'All' && c.subject !== subjectFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.subtitle && c.subtitle.toLowerCase().includes(q)) ||
          c.unit.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q) ||
          c.board.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.subject === b.subject) return a.order - b.order;
        return SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject);
      });
  }, [chapters, query, subjectFilter]);

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-10">
      <PageHeader
        title="Search Chapter"
        subtitle="Instant Class 10 chapter finder across English, Science, Maths, संस्कृतम्, ગુજરાતી & Social Science"
        examDate={examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
      />

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="global-chapter-search" className="sr-only">
            Search Class 10 chapters in English, Gujarati, or Sanskrit
          </label>
          <input
            id="global-chapter-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search e.g. Electricity, Trigonometry, વૈષ્ણવજન, स्वस्थवृत्तम्..."
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSubjectFilter('All')}
            className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-bold shrink-0 border ${
              subjectFilter === 'All'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            All ({chapters.length})
          </button>
          {SUBJECTS.map((sub) => {
            const meta = SUBJECT_META[sub];
            const active = subjectFilter === sub;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setSubjectFilter(sub)}
                style={active ? { backgroundColor: meta.hex, borderColor: meta.hex } : undefined}
                className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-bold shrink-0 border inline-flex items-center gap-1.5 ${
                  active
                    ? 'text-white'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <SubjectIcon subject={sub} className="w-3.5 h-3.5" />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
        Showing {results.length} {results.length === 1 ? 'chapter' : 'chapters'}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-2xs">
        {results.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No chapters matched &ldquo;{query}&rdquo;. Try searching by subject, unit, or English /
            Gujarati / Sanskrit title.
          </div>
        ) : (
          results.slice(0, 60).map((ch) => {
            const meta = SUBJECT_META[ch.subject];
            const status = chapterStatuses[ch.id] ?? 'not_started';
            const stats = statsByChapter.get(ch.id);
            return (
              <div
                key={ch.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onCycleStatus(ch.id)}
                    aria-label={`Change status for ${ch.name}`}
                    className="mt-0.5 shrink-0"
                  >
                    {status === 'mastered' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : status === 'in_progress' ? (
                      <Clock className="w-5 h-5 text-amber-500" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-bold text-slate-900 dark:text-white ${getChapterTextClass(
                        ch.subject
                      )}`}
                    >
                      {ch.order}. {ch.name}
                    </div>
                    {ch.subtitle && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {ch.subtitle}
                      </div>
                    )}
                    <div className="flex items-center gap-2 flex-wrap mt-1 text-[11px]">
                      <span className="font-bold" style={{ color: meta.hex }}>
                        {ch.subject}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {ch.unit} ({ch.board})
                      </span>
                      {stats && stats.minutes > 0 && (
                        <>
                          <span className="text-slate-400">·</span>
                          <span className="font-semibold text-teal-600 dark:text-teal-400 tabular-nums">
                            {formatMinutes(stats.minutes)} studied
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onLogForChapter(ch.subject, ch.id)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-xs font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Log
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
