import {
  Class10Subject,
  ConfidenceLevel,
  ExamScorecard,
  StudyEntry,
  StudyPlannerState,
  StudyType,
} from '../types';
import {
  SUBJECTS,
  createDemoSeedState,
  createEmptyFreshState,
  createFreshWithExamsState,
  getTodayIso,
} from '../data/class10Data';

const STORAGE_KEY = 'hemani_class10_study_planner_v4';
const LEGACY_KEYS = [
  'hemani_class10_study_planner_v3',
  'hemani_class10_study_planner_v2',
  'hemani_class10_study_planner_v1',
];

const VALID_SUBJECTS = new Set<string>(SUBJECTS);

function normalizeSubject(raw: unknown): Class10Subject {
  if (typeof raw === 'string' && VALID_SUBJECTS.has(raw)) {
    return raw as Class10Subject;
  }
  return 'Science';
}

function normalizeStudyType(raw: unknown): StudyType {
  switch (raw) {
    case 'Class':
      return 'Class';
    case 'Self Study':
      return 'Self Study';
    case 'Revision':
      return 'Revision';
    case 'Papers':
    case 'Previous Year Paper':
      return 'Papers';
    case 'Practice':
    case 'Practice Questions':
    case 'Textbook Exercise':
      return 'Practice';
    case 'Analysis':
    case 'Test Analysis':
      return 'Analysis';
    default:
      return 'Self Study';
  }
}

function normalizeConfidence(raw: unknown): ConfidenceLevel {
  if (raw === 'High' || raw === 'Medium' || raw === 'Low') return raw;
  const num = Number(raw);
  if (!Number.isNaN(num)) {
    if (num >= 4) return 'High';
    if (num <= 2) return 'Low';
    return 'Medium';
  }
  return 'Medium';
}

function normalizeEntry(entry: StudyEntry): StudyEntry {
  return {
    ...entry,
    subject: normalizeSubject(entry.subject),
    studyType: normalizeStudyType(entry.studyType),
    confidence: normalizeConfidence(entry.confidence),
    durationMinutes: Math.max(0, Number(entry.durationMinutes) || 0),
    practiceSolved: Math.max(0, Number(entry.practiceSolved) || 0),
    practiceCorrect: Math.max(0, Number(entry.practiceCorrect) || 0),
    practiceWrong: Math.max(0, Number(entry.practiceWrong) || 0),
  };
}

function normalizeExam(exam: ExamScorecard): ExamScorecard {
  const subjectMarks = Array.isArray(exam.subjectMarks)
    ? exam.subjectMarks
        .filter((m) => m && VALID_SUBJECTS.has(String(m.subject)))
        .map((m) => ({
          subject: normalizeSubject(m.subject),
          obtained: Math.max(0, Number(m.obtained) || 0),
          maxMarks: Math.max(1, Number(m.maxMarks) || 100),
        }))
    : [];
  const mistakeChapters = Array.isArray(exam.mistakeChapters)
    ? exam.mistakeChapters.map((m) => ({
        subject: normalizeSubject(m.subject),
        chapterId: m.chapterId,
        chapterName: String(m.chapterName || ''),
      }))
    : undefined;
  return {
    id: String(exam.id || `exam-${Date.now()}`),
    title: String(exam.title || 'Class 10 Exam'),
    examType: exam.examType || 'Unit Test',
    date: String(exam.date || getTodayIso()),
    achievedMarks: exam.achievedMarks !== undefined ? Number(exam.achievedMarks) || 0 : undefined,
    maxMarks: exam.maxMarks !== undefined ? Number(exam.maxMarks) || 100 : undefined,
    subjectMarks,
    weakChapters: Array.isArray(exam.weakChapters) ? exam.weakChapters.map(String) : [],
    mistakeChapters,
    notes: String(exam.notes || ''),
  };
}

function readLegacyExams(): { exams?: ExamScorecard[]; darkMode?: boolean } {
  for (const key of LEGACY_KEYS) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<StudyPlannerState>;
      if (parsed && Array.isArray(parsed.exams)) {
        return {
          exams: parsed.exams.map(normalizeExam),
          darkMode: typeof parsed.darkMode === 'boolean' ? parsed.darkMode : undefined,
        };
      }
    } catch {
      // Ignore corrupt legacy entry
    }
  }
  return {};
}

export function loadPlannerState(): StudyPlannerState {
  const todayIso = getTodayIso();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const legacy = readLegacyExams();
      const fresh = createFreshWithExamsState(todayIso, legacy.exams);
      if (typeof legacy.darkMode === 'boolean') {
        fresh.darkMode = legacy.darkMode;
      }
      savePlannerState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<StudyPlannerState>;
    if (!parsed || !Array.isArray(parsed.chapters) || !Array.isArray(parsed.entries)) {
      const fresh = createFreshWithExamsState(todayIso);
      savePlannerState(fresh);
      return fresh;
    }
    const fallback = createFreshWithExamsState(todayIso, []);
    const validChapters = parsed.chapters.filter(
      (c) => c && VALID_SUBJECTS.has(String(c.subject))
    );
    return {
      ...fallback,
      ...parsed,
      version: 4,
      weeklyTargetHours: Number(parsed.weeklyTargetHours) || 28,
      chapters: validChapters.length > 0 ? validChapters : fallback.chapters,
      entries: parsed.entries.map(normalizeEntry),
      revisions: Array.isArray(parsed.revisions)
        ? parsed.revisions.filter((r) => r && VALID_SUBJECTS.has(String(r.subject)))
        : [],
      exams: Array.isArray(parsed.exams) ? parsed.exams.map(normalizeExam) : fallback.exams,
      focusTasks: Array.isArray(parsed.focusTasks)
        ? parsed.focusTasks.filter((t) => t && VALID_SUBJECTS.has(String(t.subject)))
        : [],
      tomorrowGoals: Array.isArray(parsed.tomorrowGoals) ? parsed.tomorrowGoals : [],
      chapterStatuses: parsed.chapterStatuses ?? {},
      savedRoadmap: parsed.savedRoadmap ?? null,
    };
  } catch {
    return createFreshWithExamsState(todayIso);
  }
}

export function savePlannerState(state: StudyPlannerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetFreshKeepExams(currentState: StudyPlannerState): StudyPlannerState {
  const fresh = createFreshWithExamsState(getTodayIso(), currentState.exams);
  fresh.darkMode = currentState.darkMode;
  fresh.chapters = currentState.chapters;
  savePlannerState(fresh);
  return fresh;
}

export function resetToDemoState(): StudyPlannerState {
  const seeded = createDemoSeedState(getTodayIso());
  savePlannerState(seeded);
  return seeded;
}

export function resetToEmptyState(): StudyPlannerState {
  const fresh = createEmptyFreshState(getTodayIso());
  savePlannerState(fresh);
  return fresh;
}

export function exportPlannerJson(state: StudyPlannerState): string {
  return JSON.stringify(state, null, 2);
}

export function parseImportedPlannerJson(raw: string): StudyPlannerState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<StudyPlannerState>;
    if (
      !parsed ||
      !Array.isArray(parsed.chapters) ||
      !Array.isArray(parsed.entries) ||
      !Array.isArray(parsed.exams)
    ) {
      return null;
    }
    const fallback = createFreshWithExamsState(getTodayIso(), []);
    const validChapters = parsed.chapters.filter(
      (c) => c && VALID_SUBJECTS.has(String(c.subject))
    );
    return {
      ...fallback,
      ...parsed,
      version: 4,
      weeklyTargetHours: Number(parsed.weeklyTargetHours) || 28,
      chapters: validChapters.length > 0 ? validChapters : fallback.chapters,
      entries: parsed.entries.map(normalizeEntry),
      exams: parsed.exams.map(normalizeExam),
      revisions: Array.isArray(parsed.revisions)
        ? parsed.revisions.filter((r) => r && VALID_SUBJECTS.has(String(r.subject)))
        : [],
      focusTasks: Array.isArray(parsed.focusTasks)
        ? parsed.focusTasks.filter((t) => t && VALID_SUBJECTS.has(String(t.subject)))
        : [],
      tomorrowGoals: Array.isArray(parsed.tomorrowGoals) ? parsed.tomorrowGoals : [],
      chapterStatuses: parsed.chapterStatuses ?? {},
      savedRoadmap: parsed.savedRoadmap ?? null,
    };
  } catch {
    return null;
  }
}
