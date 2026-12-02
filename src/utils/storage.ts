import { ConfidenceLevel, StudyEntry, StudyPlannerState, StudyType } from '../types';
import { createDemoSeedState, createEmptyFreshState, getTodayIso } from '../data/class10Data';

const STORAGE_KEY = 'hemani_class10_study_planner_v3';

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
    studyType: normalizeStudyType(entry.studyType),
    confidence: normalizeConfidence(entry.confidence),
  };
}

export function loadPlannerState(): StudyPlannerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createDemoSeedState(getTodayIso());
      savePlannerState(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<StudyPlannerState>;
    if (!parsed || !Array.isArray(parsed.chapters) || !Array.isArray(parsed.entries)) {
      const seeded = createDemoSeedState(getTodayIso());
      savePlannerState(seeded);
      return seeded;
    }
    const fallback = createDemoSeedState(getTodayIso());
    return {
      ...fallback,
      ...parsed,
      version: 3,
      weeklyTargetHours: Number(parsed.weeklyTargetHours) || 28,
      chapters: parsed.chapters,
      entries: parsed.entries.map(normalizeEntry),
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions : fallback.revisions,
      exams: Array.isArray(parsed.exams) ? parsed.exams : fallback.exams,
      focusTasks: Array.isArray(parsed.focusTasks) ? parsed.focusTasks : fallback.focusTasks,
      tomorrowGoals: Array.isArray(parsed.tomorrowGoals)
        ? parsed.tomorrowGoals
        : fallback.tomorrowGoals,
      chapterStatuses: parsed.chapterStatuses ?? fallback.chapterStatuses,
    };
  } catch {
    return createDemoSeedState(getTodayIso());
  }
}

export function savePlannerState(state: StudyPlannerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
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
    const fallback = createDemoSeedState(getTodayIso());
    return {
      ...fallback,
      ...parsed,
      version: 3,
      weeklyTargetHours: Number(parsed.weeklyTargetHours) || 28,
      chapters: parsed.chapters,
      entries: parsed.entries.map(normalizeEntry),
      exams: parsed.exams,
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions : [],
      focusTasks: Array.isArray(parsed.focusTasks) ? parsed.focusTasks : [],
      tomorrowGoals: Array.isArray(parsed.tomorrowGoals) ? parsed.tomorrowGoals : [],
      chapterStatuses: parsed.chapterStatuses ?? {},
    };
  } catch {
    return null;
  }
}
