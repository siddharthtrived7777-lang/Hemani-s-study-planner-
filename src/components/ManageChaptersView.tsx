import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { BoardType, Chapter, Class10Subject } from '../types';
import { SUBJECTS, SUBJECT_META } from '../data/class10Data';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface ManageChaptersViewProps {
  chapters: Chapter[];
  examDate: string;
  todayIso: string;
  initialSubject?: Class10Subject;
  onUpdateExamDate: (newDate: string) => void;
  onAddChapter: (input: {
    name: string;
    subtitle?: string;
    subject: Class10Subject;
    unit: string;
    board: BoardType;
  }) => void;
  onRenameChapter: (
    chapterId: string,
    newName: string,
    newUnit?: string,
    newSubtitle?: string
  ) => void;
  onReorderChapter: (chapterId: string, direction: 'up' | 'down') => void;
  onDeleteChapter: (chapterId: string) => void;
  onResetSubjectChapters: (subject: Class10Subject) => void;
  onBackToSyllabus: () => void;
}

export const ManageChaptersView: React.FC<ManageChaptersViewProps> = ({
  chapters,
  examDate,
  todayIso,
  initialSubject = 'Science',
  onUpdateExamDate,
  onAddChapter,
  onRenameChapter,
  onReorderChapter,
  onDeleteChapter,
  onResetSubjectChapters,
  onBackToSyllabus,
}) => {
  const [subject, setSubject] = useState<Class10Subject>(initialSubject);
  const [newName, setNewName] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newUnit, setNewUnit] = useState('');
  const [newBoard, setNewBoard] = useState<BoardType>(SUBJECT_META[initialSubject].board);
  const [formError, setFormError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editUnit, setEditUnit] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');

  const [confirmReset, setConfirmReset] = useState(false);

  const subjectChapters = chapters
    .filter((c) => c.subject === subject)
    .sort((a, b) => a.order - b.order);

  const meta = SUBJECT_META[subject];

  const handleSelectSubject = (nextSub: Class10Subject) => {
    setSubject(nextSub);
    setNewBoard(SUBJECT_META[nextSub].board);
    setEditingId(null);
    setConfirmReset(false);
    setFormError(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setFormError('Please enter a chapter name before adding.');
      return;
    }
    setFormError(null);
    onAddChapter({
      name: newName.trim(),
      subtitle: newSubtitle.trim() || undefined,
      subject,
      unit: newUnit.trim() || 'General',
      board: newBoard,
    });
    setNewName('');
    setNewSubtitle('');
    setNewUnit('');
  };

  const startEditing = (ch: Chapter) => {
    setEditingId(ch.id);
    setEditName(ch.name);
    setEditUnit(ch.unit);
    setEditSubtitle(ch.subtitle ?? '');
  };

  const saveEdit = (chapterId: string) => {
    if (!editName.trim()) return;
    onRenameChapter(chapterId, editName.trim(), editUnit.trim(), editSubtitle.trim());
    setEditingId(null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-10">
      <div className="space-y-2">
        <button
          type="button"
          onClick={onBackToSyllabus}
          className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Back to Syllabus Tracker
        </button>
        <PageHeader
          title="Manage Chapters"
          subtitle="Add, rename, reorder, or remove chapters for any subject to match your school textbook."
          examDate={examDate}
          todayIso={todayIso}
          onUpdateExamDate={onUpdateExamDate}
          rightSlot={
            confirmReset ? (
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800">
                <span className="text-xs font-medium text-amber-800 dark:text-amber-200">
                  Restore default {subject} list?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetSubjectChapters(subject);
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-1 rounded-lg text-xs text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset {meta.shortLabel} Defaults
              </button>
            )
          }
        />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {SUBJECTS.map((sub) => {
          const m = SUBJECT_META[sub];
          const active = subject === sub;
          return (
            <button
              key={sub}
              type="button"
              onClick={() => handleSelectSubject(sub)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                active
                  ? 'text-white border-transparent'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              style={active ? { backgroundColor: m.hex } : undefined}
            >
              <SubjectIcon subject={sub} className="w-3.5 h-3.5" />
              <span>{m.label}</span>
              {m.nativeLabel && <span className={m.scriptClass}>{m.nativeLabel}</span>}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleAddSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Add New Chapter to {meta.label}
            {meta.nativeLabel && (
              <span
                className={`ml-1.5 font-normal text-slate-500 dark:text-slate-400 ${meta.scriptClass}`}
              >
                ({meta.nativeLabel})
              </span>
            )}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Saved offline automatically
          </span>
        </div>

        {formError && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label
              htmlFor="new-chapter-name"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Chapter Name
            </label>
            <input
              id="new-chapter-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={
                subject === 'Gujarati'
                  ? 'e.g. કાવ્યનું નામ (Gujarati script)'
                  : subject === 'Sanskrit'
                  ? 'e.g. पाठस्य नाम (Devanagari)'
                  : 'e.g. Chapter Title'
              }
              className={`w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 ${getChapterTextClass(
                subject
              )}`}
            />
          </div>

          <div>
            <label
              htmlFor="new-chapter-unit"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Unit / Section
            </label>
            <input
              id="new-chapter-unit"
              type="text"
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              placeholder="e.g. Algebra, Prose, Grammar"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label
              htmlFor="new-chapter-board"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Board
            </label>
            <select
              id="new-chapter-board"
              value={newBoard}
              onChange={(e) => setNewBoard(e.target.value as BoardType)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="NCERT">NCERT</option>
              <option value="GSEB">GSEB</option>
            </select>
          </div>
        </div>

        {(subject === 'Gujarati' || subject === 'Sanskrit') && (
          <div>
            <label
              htmlFor="new-chapter-subtitle"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Optional English meaning / author note
            </label>
            <input
              id="new-chapter-subtitle"
              type="text"
              value={newSubtitle}
              onChange={(e) => setNewSubtitle(e.target.value)}
              placeholder="e.g. Author name or English translation"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            />
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors"
            style={{ backgroundColor: meta.hex }}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Chapter
          </button>
        </div>
      </form>

      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {meta.label} Chapters ({subjectChapters.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Use arrows to reorder
          </span>
        </div>

        {subjectChapters.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No chapters in {meta.label} yet. Add your first chapter above.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {subjectChapters.map((ch, idx) => {
              const isEditing = editingId === ch.id;
              return (
                <li
                  key={ch.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <span className="font-mono text-xs font-semibold text-slate-400 pt-1 w-6 shrink-0 tabular-nums">
                      {String(ch.order).padStart(2, '0')}
                    </span>

                    {isEditing ? (
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editName}
                          aria-label="Edit chapter name"
                          onChange={(e) => setEditName(e.target.value)}
                          className={`h-10 px-3 rounded-lg border border-indigo-400 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white ${getChapterTextClass(
                            subject
                          )}`}
                        />
                        <input
                          type="text"
                          value={editUnit}
                          aria-label="Edit chapter unit"
                          onChange={(e) => setEditUnit(e.target.value)}
                          placeholder="Unit / Section"
                          className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                        />
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium text-slate-900 dark:text-slate-100 ${getChapterTextClass(
                            subject
                          )}`}
                        >
                          {ch.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5">
                          <span>{ch.unit}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ch.board}</span>
                          {ch.subtitle && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className={getChapterTextClass(subject)}>{ch.subtitle}</span>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 pl-9 sm:pl-0 shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={() => saveEdit(ch.id)}
                          aria-label={`Save rename for ${ch.name}`}
                          className="min-h-[38px] min-w-[38px] rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel rename"
                          className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onReorderChapter(ch.id, 'up')}
                          aria-label={`Move ${ch.name} up`}
                          className="min-h-[38px] min-w-[38px] rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center transition-colors"
                        >
                          <ArrowUp className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === subjectChapters.length - 1}
                          onClick={() => onReorderChapter(ch.id, 'down')}
                          aria-label={`Move ${ch.name} down`}
                          className="min-h-[38px] min-w-[38px] rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center transition-colors"
                        >
                          <ArrowDown className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(ch)}
                          aria-label={`Rename ${ch.name}`}
                          className="min-h-[38px] min-w-[38px] rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center justify-center transition-colors"
                        >
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteChapter(ch.id)}
                          aria-label={`Delete ${ch.name}`}
                          className="min-h-[38px] min-w-[38px] rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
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
