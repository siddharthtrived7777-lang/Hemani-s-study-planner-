import {
  BoardType,
  Chapter,
  ChapterStatus,
  Class10Subject,
  ExamScorecard,
  RevisionTask,
  RoadmapBlock,
  RoadmapDay,
  RoadmapPlan,
  StudyEntry,
  StudyType,
} from '../types';
import {
  SPACED_REVISION_INTERVALS,
  STUDY_TYPES,
  SUBJECTS,
  SUBJECT_META,
} from '../data/class10Data';

export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

export function daysBetweenIso(startIso: string, endIso: string): number {
  if (!startIso || !endIso) return 0;
  const [y1, m1, d1] = startIso.split('-').map(Number);
  const [y2, m2, d2] = endIso.split('-').map(Number);
  if ([y1, m1, d1, y2, m2, d2].some((n) => !n || Number.isNaN(n))) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

// ==================== STREAK ENGINE ====================

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  studiedTodayMinutes: number;
  activeDaysLast7: number;
  encouragement: string;
}

export function calculateStreakStats(
  entries: StudyEntry[],
  todayIso: string,
  studentName: string = 'Hemani'
): StreakStats {
  const uniqueDates = Array.from(new Set(entries.map((e) => e.date))).sort();
  const dateSet = new Set(uniqueDates);

  const studiedTodayMinutes = entries
    .filter((e) => e.date === todayIso)
    .reduce((sum, e) => sum + e.durationMinutes, 0);

  let currentStreak = 0;
  let cursor = dateSet.has(todayIso) ? todayIso : addDaysIso(todayIso, -1);
  if (dateSet.has(cursor)) {
    while (dateSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysIso(cursor, -1);
    }
  }

  let longestStreak = 0;
  let running = 0;
  for (let i = 0; i < uniqueDates.length; i += 1) {
    if (i === 0) {
      running = 1;
    } else if (daysBetweenIso(uniqueDates[i - 1], uniqueDates[i]) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
  }

  let activeDaysLast7 = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    if (dateSet.has(addDaysIso(todayIso, -offset))) {
      activeDaysLast7 += 1;
    }
  }

  let encouragement = `Ready for a fresh study session, ${studentName}?`;
  if (currentStreak >= 7) {
    encouragement = `Unstoppable ${currentStreak}-day streak, ${studentName}! Keep shining!`;
  } else if (currentStreak >= 3) {
    encouragement = `Great streak, ${studentName}! ${currentStreak} days in a row.`;
  } else if (currentStreak >= 1) {
    encouragement = `Nice momentum, ${studentName}! Keep building your streak.`;
  }

  return {
    currentStreak,
    longestStreak,
    studiedTodayMinutes,
    activeDaysLast7,
    encouragement,
  };
}

// ==================== SPACED REVISION ENGINE ====================

export function createSpacedRevisionsForEntry(
  chapter: Pick<Chapter, 'id' | 'name' | 'subject'>,
  baseDateIso: string,
  sourceEntryId: string,
  existingRevisions: RevisionTask[]
): RevisionTask[] {
  const newTasks: RevisionTask[] = [];
  for (const intervalDays of SPACED_REVISION_INTERVALS) {
    const dueDate = addDaysIso(baseDateIso, intervalDays);
    const duplicate = existingRevisions.some(
      (r) =>
        !r.completed &&
        r.chapterId === chapter.id &&
        r.intervalDays === intervalDays &&
        r.dueDate === dueDate
    );
    if (!duplicate) {
      newTasks.push({
        id: `rev-${sourceEntryId}-${intervalDays}-${Math.random().toString(36).slice(2, 6)}`,
        chapterId: chapter.id,
        chapterName: chapter.name,
        subject: chapter.subject,
        intervalDays,
        dueDate,
        completed: false,
        sourceEntryId,
      });
    }
  }
  return newTasks;
}

export interface RevisionBuckets {
  overdue: RevisionTask[];
  dueToday: RevisionTask[];
  upcoming: RevisionTask[];
  completed: RevisionTask[];
}

export function bucketRevisions(
  revisions: RevisionTask[],
  todayIso: string
): RevisionBuckets {
  const overdue: RevisionTask[] = [];
  const dueToday: RevisionTask[] = [];
  const upcoming: RevisionTask[] = [];
  const completed: RevisionTask[] = [];

  for (const task of revisions) {
    if (task.completed) {
      completed.push(task);
    } else if (task.dueDate < todayIso) {
      overdue.push(task);
    } else if (task.dueDate === todayIso) {
      dueToday.push(task);
    } else {
      upcoming.push(task);
    }
  }

  const byDueAsc = (a: RevisionTask, b: RevisionTask) => a.dueDate.localeCompare(b.dueDate);
  overdue.sort(byDueAsc);
  dueToday.sort((a, b) => a.intervalDays - b.intervalDays);
  upcoming.sort(byDueAsc);
  completed.sort((a, b) => (b.completedDate || b.dueDate).localeCompare(a.completedDate || a.dueDate));

  return { overdue, dueToday, upcoming, completed };
}

// ==================== EXAM SCORECARD ENGINE ====================

export interface ExamSummary {
  totalObtained: number;
  totalMax: number;
  percentage: number;
}

export function computeExamSummary(exam: ExamScorecard): ExamSummary {
  const marks = Array.isArray(exam?.subjectMarks) ? exam.subjectMarks : [];
  const sumObt = marks.reduce((s, m) => s + Number(m.obtained || 0), 0);
  const sumMax = marks.reduce((s, m) => s + Number(m.maxMarks || 0), 0);
  const totalObtained = sumMax > 0 ? sumObt : Number(exam?.achievedMarks || 0);
  const totalMax = sumMax > 0 ? sumMax : Number(exam?.maxMarks || 0);
  const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
  return { totalObtained, totalMax, percentage };
}

export interface ExamTrendPoint {
  id: string;
  label: string;
  date: string;
  examType: string;
  percentage: number;
  English?: number;
  Science?: number;
  Mathematics?: number;
  Sanskrit?: number;
  Gujarati?: number;
  'Social Science'?: number;
}

export function buildExamTrendData(exams: ExamScorecard[]): ExamTrendPoint[] {
  const sorted = [...exams].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((exam) => {
    const summary = computeExamSummary(exam);
    const point: ExamTrendPoint = {
      id: exam.id,
      label: exam.title,
      date: formatShortDate(exam.date),
      examType: exam.examType,
      percentage: summary.percentage,
    };
    for (const mark of exam.subjectMarks) {
      if (mark.maxMarks > 0) {
        point[mark.subject] = Math.round((mark.obtained / mark.maxMarks) * 100);
      }
    }
    return point;
  });
}

// ==================== ANALYTICS ENGINE ====================

export interface SubjectAnalytics {
  subject: Class10Subject;
  totalMinutes: number;
  totalHours: number;
  sessionsCount: number;
  practiceSolved: number;
  practiceCorrect: number;
  practiceWrong: number;
  accuracyPercent: number;
  masteredChapters: number;
  inProgressChapters: number;
  totalChapters: number;
  syllabusPercent: number;
  latestExamPercent: number | null;
}

export interface WeakChapterInsight {
  chapterName: string;
  subject: Class10Subject;
  reason: string;
  accuracyPercent?: number;
}

export interface StudyAnalyticsSummary {
  totalMinutes: number;
  totalHours: number;
  totalSessions: number;
  totalPracticeSolved: number;
  totalPracticeCorrect: number;
  totalPracticeWrong: number;
  overallAccuracy: number;
  overallSyllabusPercent: number;
  masteredTotal: number;
  chaptersTotal: number;
  bySubject: SubjectAnalytics[];
  byStudyType: Array<{ studyType: StudyType; minutes: number; sessions: number }>;
  dailySeries: Array<{ date: string; label: string; minutes: number; hours: number; practiceSolved: number }>;
  weakChapters: WeakChapterInsight[];
  suggestedWeakSubjects: Class10Subject[];
}

export function computeAnalytics(
  entries: StudyEntry[],
  chapters: Chapter[],
  chapterStatuses: Record<string, ChapterStatus>,
  exams: ExamScorecard[],
  todayIso: string
): StudyAnalyticsSummary {
  const sortedExams = [...exams].sort((a, b) => b.date.localeCompare(a.date));
  const latestExam = sortedExams[0] ?? null;

  const bySubject: SubjectAnalytics[] = SUBJECTS.map((subject) => {
    const subEntries = entries.filter((e) => e.subject === subject);
    const subChapters = chapters.filter((c) => c.subject === subject);
    const totalMinutes = subEntries.reduce((s, e) => s + e.durationMinutes, 0);
    const practiceSolved = subEntries.reduce((s, e) => s + e.practiceSolved, 0);
    const practiceCorrect = subEntries.reduce((s, e) => s + e.practiceCorrect, 0);
    const practiceWrong = subEntries.reduce((s, e) => s + e.practiceWrong, 0);
    const accuracyPercent =
      practiceSolved > 0 ? Math.round((practiceCorrect / practiceSolved) * 100) : 0;

    const masteredChapters = subChapters.filter((c) => chapterStatuses[c.id] === 'mastered').length;
    const inProgressChapters = subChapters.filter(
      (c) => chapterStatuses[c.id] === 'in_progress'
    ).length;
    const totalChapters = subChapters.length;
    const syllabusPercent =
      totalChapters > 0
        ? Math.round(((masteredChapters + inProgressChapters * 0.45) / totalChapters) * 100)
        : 0;

    const latestMark = latestExam?.subjectMarks.find((m) => m.subject === subject);
    const latestExamPercent =
      latestMark && latestMark.maxMarks > 0
        ? Math.round((latestMark.obtained / latestMark.maxMarks) * 100)
        : null;

    return {
      subject,
      totalMinutes,
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      sessionsCount: subEntries.length,
      practiceSolved,
      practiceCorrect,
      practiceWrong,
      accuracyPercent,
      masteredChapters,
      inProgressChapters,
      totalChapters,
      syllabusPercent,
      latestExamPercent,
    };
  });

  const totalMinutes = entries.reduce((s, e) => s + e.durationMinutes, 0);
  const totalPracticeSolved = entries.reduce((s, e) => s + e.practiceSolved, 0);
  const totalPracticeCorrect = entries.reduce((s, e) => s + e.practiceCorrect, 0);
  const totalPracticeWrong = entries.reduce((s, e) => s + e.practiceWrong, 0);
  const overallAccuracy =
    totalPracticeSolved > 0 ? Math.round((totalPracticeCorrect / totalPracticeSolved) * 100) : 0;

  const masteredTotal = chapters.filter((c) => chapterStatuses[c.id] === 'mastered').length;
  const inProgressTotal = chapters.filter((c) => chapterStatuses[c.id] === 'in_progress').length;
  const chaptersTotal = chapters.length;
  const overallSyllabusPercent =
    chaptersTotal > 0
      ? Math.round(((masteredTotal + inProgressTotal * 0.45) / chaptersTotal) * 100)
      : 0;

  const byStudyType = STUDY_TYPES.map((studyType) => {
    const matched = entries.filter((e) => e.studyType === studyType);
    return {
      studyType,
      minutes: matched.reduce((s, e) => s + e.durationMinutes, 0),
      sessions: matched.length,
    };
  }).filter((item) => item.sessions > 0);

  const dailySeries = Array.from({ length: 14 }, (_, idx) => {
    const date = addDaysIso(todayIso, -(13 - idx));
    const dayEntries = entries.filter((e) => e.date === date);
    const minutes = dayEntries.reduce((s, e) => s + e.durationMinutes, 0);
    const practiceSolved = dayEntries.reduce((s, e) => s + e.practiceSolved, 0);
    return {
      date,
      label: formatShortDate(date),
      minutes,
      hours: Math.round((minutes / 60) * 10) / 10,
      practiceSolved,
    };
  });

  const weakMap = new Map<string, WeakChapterInsight>();
  const chapterPerf = new Map<
    string,
    { subject: Class10Subject; name: string; solved: number; correct: number; hasLowConfidence: boolean }
  >();

  for (const e of entries) {
    const key = `${e.subject}::${e.chapterName}`;
    const prev = chapterPerf.get(key) ?? {
      subject: e.subject,
      name: e.chapterName,
      solved: 0,
      correct: 0,
      hasLowConfidence: false,
    };
    prev.solved += e.practiceSolved;
    prev.correct += e.practiceCorrect;
    if (e.confidence === 'Low') {
      prev.hasLowConfidence = true;
    }
    chapterPerf.set(key, prev);
  }

  for (const [key, perf] of chapterPerf.entries()) {
    const acc = perf.solved > 0 ? Math.round((perf.correct / perf.solved) * 100) : 100;
    if ((perf.solved >= 5 && acc < 78) || perf.hasLowConfidence) {
      weakMap.set(key, {
        chapterName: perf.name,
        subject: perf.subject,
        accuracyPercent: perf.solved > 0 ? acc : undefined,
        reason:
          perf.solved >= 5 && acc < 78
            ? `${acc}% practice accuracy (${perf.correct}/${perf.solved})`
            : 'Low confidence level — needs revision',
      });
    }
  }

  for (const exam of sortedExams.slice(0, 2)) {
    for (const weakName of exam.weakChapters) {
      const matchedChapter = chapters.find(
        (c) => c.name.toLowerCase() === weakName.toLowerCase()
      );
      const subject: Class10Subject = matchedChapter?.subject ?? 'Science';
      const key = `${subject}::${weakName}`;
      if (!weakMap.has(key)) {
        weakMap.set(key, {
          chapterName: weakName,
          subject,
          reason: `Flagged in ${exam.title}`,
        });
      }
    }
  }

  const suggestedWeakSubjects = [...bySubject]
    .sort((a, b) => {
      const scoreA = (a.latestExamPercent ?? 80) * 0.6 + a.syllabusPercent * 0.4;
      const scoreB = (b.latestExamPercent ?? 80) * 0.6 + b.syllabusPercent * 0.4;
      return scoreA - scoreB;
    })
    .slice(0, 2)
    .map((s) => s.subject);

  return {
    totalMinutes,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    totalSessions: entries.length,
    totalPracticeSolved,
    totalPracticeCorrect,
    totalPracticeWrong,
    overallAccuracy,
    overallSyllabusPercent,
    masteredTotal,
    chaptersTotal,
    bySubject,
    byStudyType,
    dailySeries,
    weakChapters: Array.from(weakMap.values()).slice(0, 8),
    suggestedWeakSubjects,
  };
}

// ==================== CHAPTER CRUD HELPERS ====================

export function addCustomChapter(
  chapters: Chapter[],
  input: { name: string; subtitle?: string; subject: Class10Subject; unit: string; board: BoardType }
): Chapter[] {
  const trimmedName = input.name.trim();
  if (!trimmedName) return chapters;
  const subjectChapters = chapters.filter((c) => c.subject === input.subject);
  const maxOrder = subjectChapters.reduce((m, c) => Math.max(m, c.order), 0);
  const newChapter: Chapter = {
    id: `custom-${input.subject.toLowerCase().replace(/\s+/g, '')}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 5)}`,
    name: trimmedName,
    subtitle: input.subtitle?.trim() || undefined,
    subject: input.subject,
    unit: input.unit.trim() || 'General',
    board: input.board,
    order: maxOrder + 1,
    isCustom: true,
  };
  return [...chapters, newChapter];
}

export function renameChapter(
  chapters: Chapter[],
  chapterId: string,
  newName: string,
  newUnit?: string,
  newSubtitle?: string
): Chapter[] {
  const trimmed = newName.trim();
  if (!trimmed) return chapters;
  return chapters.map((c) =>
    c.id === chapterId
      ? {
          ...c,
          name: trimmed,
          unit: newUnit !== undefined && newUnit.trim() ? newUnit.trim() : c.unit,
          subtitle: newSubtitle !== undefined ? newSubtitle.trim() || undefined : c.subtitle,
        }
      : c
  );
}

export function reorderChapter(
  chapters: Chapter[],
  chapterId: string,
  direction: 'up' | 'down'
): Chapter[] {
  const target = chapters.find((c) => c.id === chapterId);
  if (!target) return chapters;

  const sameSubject = chapters
    .filter((c) => c.subject === target.subject)
    .sort((a, b) => a.order - b.order);

  const index = sameSubject.findIndex((c) => c.id === chapterId);
  const swapIndex = direction === 'up' ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= sameSubject.length) return chapters;

  const reordered = [...sameSubject];
  [reordered[index], reordered[swapIndex]] = [reordered[swapIndex], reordered[index]];

  const orderMap = new Map<string, number>();
  reordered.forEach((c, idx) => orderMap.set(c.id, idx + 1));

  return chapters.map((c) => (orderMap.has(c.id) ? { ...c, order: orderMap.get(c.id)! } : c));
}

export function deleteChapter(chapters: Chapter[], chapterId: string): Chapter[] {
  const target = chapters.find((c) => c.id === chapterId);
  if (!target) return chapters;
  const remaining = chapters.filter((c) => c.id !== chapterId);
  const sameSubject = remaining
    .filter((c) => c.subject === target.subject)
    .sort((a, b) => a.order - b.order);

  const orderMap = new Map<string, number>();
  sameSubject.forEach((c, idx) => orderMap.set(c.id, idx + 1));
  return remaining.map((c) => (orderMap.has(c.id) ? { ...c, order: orderMap.get(c.id)! } : c));
}

// ==================== ALGORITHMIC CLASS 10 STUDY ROADMAP ====================

export interface RoadmapInput {
  chapters: Chapter[];
  chapterStatuses: Record<string, ChapterStatus>;
  dailyHours: number;
  weakSubjects: Class10Subject[];
  daysToExam: number;
  todayIso: string;
}

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function generateAlgorithmicRoadmap(input: RoadmapInput): RoadmapPlan {
  const dailyHours = Math.min(6, Math.max(2, Math.round(input.dailyHours * 2) / 2));
  const dailyMinutes = Math.round(dailyHours * 60);
  const weeklyTargetHours = Math.round(dailyHours * 7);
  const weakSet = new Set<Class10Subject>(input.weakSubjects);
  const isFinalSprint = input.daysToExam <= 30;

  const chapterCursor: Record<Class10Subject, number> = {
    English: 0,
    Science: 0,
    Mathematics: 0,
    Sanskrit: 0,
    Gujarati: 0,
    'Social Science': 0,
  };

  const chapterPools: Record<Class10Subject, Chapter[]> = {
    English: [],
    Science: [],
    Mathematics: [],
    Sanskrit: [],
    Gujarati: [],
    'Social Science': [],
  };

  for (const subject of SUBJECTS) {
    const ordered = input.chapters
      .filter((c) => c.subject === subject)
      .sort((a, b) => a.order - b.order);
    const inProgress = ordered.filter((c) => input.chapterStatuses[c.id] === 'in_progress');
    const notStarted = ordered.filter(
      (c) => !input.chapterStatuses[c.id] || input.chapterStatuses[c.id] === 'not_started'
    );
    const mastered = ordered.filter((c) => input.chapterStatuses[c.id] === 'mastered');
    chapterPools[subject] = isFinalSprint
      ? [...inProgress, ...mastered, ...notStarted]
      : [...inProgress, ...notStarted, ...mastered];
  }

  const pickNextChapter = (subject: Class10Subject): Chapter | null => {
    const pool = chapterPools[subject];
    if (!pool.length) return null;
    const item = pool[chapterCursor[subject] % pool.length];
    chapterCursor[subject] += 1;
    return item;
  };

  const weakList = SUBJECTS.filter((s) => weakSet.has(s));
  const primaryWeak = weakList[0] ?? 'Mathematics';
  const secondaryWeak = weakList[1] ?? 'Science';

  const daySubjectPairs: Class10Subject[][] = [
    [primaryWeak, 'English', 'Gujarati'],
    [secondaryWeak, 'Social Science', 'Sanskrit'],
    ['Mathematics', 'Science', 'English'],
    [primaryWeak, 'Gujarati', 'Social Science'],
    [secondaryWeak, 'Sanskrit', 'Mathematics'],
    ['Science', 'Social Science', primaryWeak],
    [primaryWeak, secondaryWeak, 'Gujarati'],
  ];

  const TIME_BLOCKS = ['Early Morning', 'After School', 'Evening'];

  const days: RoadmapDay[] = DAY_NAMES.map((dayName, idx) => {
    const isSunday = idx === 6;
    const subjectsForDay = Array.from(new Set(daySubjectPairs[idx]));
    for (const fallback of SUBJECTS) {
      if (subjectsForDay.length >= 3) break;
      if (!subjectsForDay.includes(fallback)) subjectsForDay.push(fallback);
    }

    const weights = subjectsForDay.map((sub, i) => {
      let w = i === 0 ? 1.45 : i === 1 ? 1.05 : 0.85;
      if (weakSet.has(sub)) w += 0.35;
      return w;
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    const blocks: RoadmapBlock[] = subjectsForDay.map((subject, bIdx) => {
      const rawMins = (weights[bIdx] / totalWeight) * dailyMinutes;
      const minutes = Math.max(30, Math.round(rawMins / 5) * 5);
      const picked = pickNextChapter(subject);
      const chapter = picked?.name ?? `${subject} Core Revision`;
      const board = SUBJECT_META[subject].board;

      let activity = 'Textbook Reading';
      let tip = `Read key concepts, highlight ${board} textbook points, and write neat short notes.`;
      let highYieldTopics: string[] = [picked?.unit ?? 'Core Unit', `${board} Exercises`, 'Board Format'];
      let practiceGoalQs = 15;

      if (isSunday) {
        activity = bIdx === 0 ? 'Practice' : 'Active Recall & Error Log';
        tip =
          bIdx === 0
            ? 'Time yourself on a past Class 10 board paper section and review mistakes calmly.'
            : 'Quick spaced revision of formulas, definitions, and weak chapters from this week.';
        highYieldTopics = ['Timed Paper Section', 'Error Log Review', 'Spaced Recall'];
        practiceGoalQs = bIdx === 0 ? 25 : 12;
      } else if (isFinalSprint) {
        activity = bIdx === 0 ? 'Practice' : 'Active Recall & Error Log';
        tip = 'Focus on board-style 3 & 4 mark questions, neat presentation, and key definitions.';
        highYieldTopics = [picked?.unit ?? 'Key Unit', '3 & 4 Mark Answers', 'Quick Recall'];
        practiceGoalQs = 20;
      } else if (subject === 'Mathematics' || subject === 'Science') {
        activity = bIdx === 0 ? 'Concept Drill' : 'Practice';
        tip = 'Solve worked examples first, then attempt 15–20 practice questions without peeking.';
        highYieldTopics = [picked?.unit ?? 'Core Formulas', 'Worked Examples', 'Numericals & Proofs'];
        practiceGoalQs = 20;
      } else if (subject === 'Gujarati' || subject === 'Sanskrit') {
        activity = bIdx === 2 ? 'Active Recall & Error Log' : 'Textbook Reading';
        tip = 'Practise clean spelling in native script, meanings, and grammar drills.';
        highYieldTopics = [picked?.unit ?? 'Lessons', 'Native Script Accuracy', 'Grammar Drill'];
        practiceGoalQs = 12;
      } else if (subject === 'Social Science') {
        activity = 'Textbook Reading';
        tip = 'Summarize answers in bullet points and practise map locations where applicable.';
        highYieldTopics = [picked?.unit ?? 'Board Points', 'Bullet Summaries', 'Map / Dates'];
        practiceGoalQs = 15;
      } else {
        activity = 'Concept Drill';
        tip = 'Review chapter themes, character sketches, and practise one short writing task.';
        highYieldTopics = [picked?.unit ?? 'Literature', 'Theme & Character', 'Answer Framing'];
        practiceGoalQs = 10;
      }

      return {
        id: `day-${idx + 1}-blk-${bIdx + 1}`,
        subject,
        chapter,
        chapterId: picked?.id,
        activity,
        timeBlock: TIME_BLOCKS[bIdx % TIME_BLOCKS.length],
        minutes,
        tip,
        highYieldTopics,
        practiceGoalQs,
        completed: false,
      };
    });

    const totalMinutes = blocks.reduce((s, b) => s + b.minutes, 0);
    const theme = isSunday
      ? 'Weekly Revision & Past Paper Day'
      : isFinalSprint
      ? 'Pre-Exam Board Revision Focus'
      : idx % 2 === 0
      ? 'Core Concept + Practice Balance'
      : 'Language Fluency + Application Mix';

    return {
      dayLabel: `Day ${idx + 1} · ${dayName}`,
      theme,
      totalMinutes,
      confidenceRule:
        'Only mark a chapter High Confidence after scoring ≥85% on its practice questions without looking at solutions.',
      exitCriteria: [
        `Complete all ${blocks.length} scheduled study blocks (${formatMinutes(totalMinutes)} total).`,
        'Log every finished session so Spaced Revisions update automatically.',
        'Write at least 3 tricky points or mistakes into your notebook before closing.',
      ],
      blocks,
    };
  });

  const weakText =
    weakList.length > 0
      ? `Extra daily time is reserved for ${weakList.join(' & ')}.`
      : 'All 6 Class 10 subjects are evenly rotated.';

  return {
    id: `plan-${Date.now()}`,
    generatedAt: input.todayIso,
    source: 'algorithmic',
    dailyHours,
    weeklyTargetHours,
    schoolHoursNote: 'School: 7:30 AM – 1:30 PM',
    weakSubjects: input.weakSubjects,
    summary: isFinalSprint
      ? `Pre-exam sprint plan (${dailyHours} hrs/day · ${weeklyTargetHours}h/week) for the final ${Math.max(
          1,
          input.daysToExam
        )} days before the GSEB SSC Board Exam. ${weakText}`
      : `Balanced ${dailyHours}-hour Class 10 weekly schedule (${weeklyTargetHours}h/week) rotating all 6 subjects without burnout. ${weakText}`,
    strategyTips: [
      `Stick to ${dailyHours} focused hours split into Early Morning, After School & Evening blocks with short breaks.`,
      'Complete your Spaced Revisions due today before starting a brand-new chapter.',
      'Use Day 7 for one timed sample paper section and updating weak chapters on your Exam Scorecard.',
    ],
    days,
  };
}

// ==================== DASHBOARD & LOG HELPERS ====================

export function calculateDurationFromTimes(startTime: string, endTime: string): number {
  if (!startTime || !endTime) return 0;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  if (endTotal >= startTotal) {
    return endTotal - startTotal;
  }
  // Handle crossing midnight
  return 24 * 60 - startTotal + endTotal;
}

export function formatDurationVerbose(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins === 0) return '0 mins';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} ${m === 1 ? 'min' : 'mins'}`;
  if (m === 0) return `${h} ${h === 1 ? 'hr' : 'hrs'}`;
  return `${h} ${h === 1 ? 'hr' : 'hrs'} ${m} ${m === 1 ? 'min' : 'mins'}`;
}

export interface ProgressBlocks {
  thisWeekMinutes: number;
  thisWeekSessions: number;
  thisMonthMinutes: number;
  thisMonthSessions: number;
  lifetimeMinutes: number;
  lifetimeSessions: number;
}

export function computeProgressBlocks(entries: StudyEntry[], todayIso: string): ProgressBlocks {
  const weekCutoff = addDaysIso(todayIso, -6);
  const currentMonthPrefix = todayIso.slice(0, 7);

  let thisWeekMinutes = 0;
  let thisWeekSessions = 0;
  let thisMonthMinutes = 0;
  let thisMonthSessions = 0;
  let lifetimeMinutes = 0;

  for (const e of entries) {
    lifetimeMinutes += e.durationMinutes;
    if (e.date >= weekCutoff && e.date <= todayIso) {
      thisWeekMinutes += e.durationMinutes;
      thisWeekSessions += 1;
    }
    if (e.date.startsWith(currentMonthPrefix)) {
      thisMonthMinutes += e.durationMinutes;
      thisMonthSessions += 1;
    }
  }

  return {
    thisWeekMinutes,
    thisWeekSessions,
    thisMonthMinutes,
    thisMonthSessions,
    lifetimeMinutes,
    lifetimeSessions: entries.length,
  };
}

export interface TodayStudyLoad {
  totalMinutes: number;
  totalHours: number;
  targetPercent: number;
  byStudyType: Record<StudyType, number>;
}

export function computeTodayStudyLoad(
  entries: StudyEntry[],
  todayIso: string,
  dailyGoalMinutes: number
): TodayStudyLoad {
  const byStudyType: Record<StudyType, number> = {
    Class: 0,
    'Self Study': 0,
    Revision: 0,
    Papers: 0,
    Practice: 0,
    Analysis: 0,
  };

  let totalMinutes = 0;
  for (const e of entries) {
    if (e.date === todayIso) {
      totalMinutes += e.durationMinutes;
      if (byStudyType[e.studyType] !== undefined) {
        byStudyType[e.studyType] += e.durationMinutes;
      }
    }
  }

  const targetPercent =
    dailyGoalMinutes > 0 ? Math.min(100, Math.round((totalMinutes / dailyGoalMinutes) * 100)) : 0;

  return {
    totalMinutes,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    targetPercent,
    byStudyType,
  };
}

export interface WeeklyBalanceStatus {
  statusLabel: string;
  summary: string;
  tone: 'balanced' | 'attention' | 'empty';
  strongestSubject: Class10Subject | null;
  weakestSubject: Class10Subject | null;
  coveredSubjectsCount: number;
}

export function computeWeeklyBalanceStatus(
  entries: StudyEntry[],
  todayIso: string
): WeeklyBalanceStatus {
  const weekCutoff = addDaysIso(todayIso, -6);
  const weekEntries = entries.filter((e) => e.date >= weekCutoff && e.date <= todayIso);

  if (weekEntries.length === 0) {
    return {
      statusLabel: 'No sessions logged this week',
      summary: 'Log your first Class 10 session to start tracking subject balance across all 6 subjects.',
      tone: 'empty',
      strongestSubject: null,
      weakestSubject: null,
      coveredSubjectsCount: 0,
    };
  }

  const minutesBySubject: Record<Class10Subject, number> = {
    English: 0,
    Science: 0,
    Mathematics: 0,
    Sanskrit: 0,
    Gujarati: 0,
    'Social Science': 0,
  };

  for (const e of weekEntries) {
    minutesBySubject[e.subject] += e.durationMinutes;
  }

  const ranked = SUBJECTS.map((s) => ({ subject: s, minutes: minutesBySubject[s] })).sort(
    (a, b) => b.minutes - a.minutes
  );

  const coveredSubjectsCount = ranked.filter((r) => r.minutes > 0).length;
  const strongestSubject = ranked[0].subject;
  const weakestSubject = ranked[ranked.length - 1].subject;
  const totalWeekMins = ranked.reduce((s, r) => s + r.minutes, 0);
  const topShare = totalWeekMins > 0 ? Math.round((ranked[0].minutes / totalWeekMins) * 100) : 0;

  if (coveredSubjectsCount === 6 && topShare <= 35) {
    return {
      statusLabel: 'Well Balanced Across All 6 Subjects',
      summary: `Great consistency, Hemani! All 6 subjects studied this week. Give ${weakestSubject} a small boost next.`,
      tone: 'balanced',
      strongestSubject,
      weakestSubject,
      coveredSubjectsCount,
    };
  }

  return {
    statusLabel: `${coveredSubjectsCount}/6 Subjects Covered This Week`,
    summary: `${strongestSubject} leads (${topShare}% of weekly time). Schedule a short block for ${weakestSubject} to keep your board prep balanced.`,
    tone: 'attention',
    strongestSubject,
    weakestSubject,
    coveredSubjectsCount,
  };
}

export interface SubjectAllocationRow {
  subject: Class10Subject;
  minutes: number;
  hours: number;
  percent: number;
}

export function computeSubjectTimeAllocation(
  entries: StudyEntry[],
  mode: 'all' | 'today',
  todayIso: string
): { totalMinutes: number; rows: SubjectAllocationRow[] } {
  const filtered = mode === 'today' ? entries.filter((e) => e.date === todayIso) : entries;
  const totalMinutes = filtered.reduce((s, e) => s + e.durationMinutes, 0);

  const rows: SubjectAllocationRow[] = SUBJECTS.map((subject) => {
    const minutes = filtered
      .filter((e) => e.subject === subject)
      .reduce((s, e) => s + e.durationMinutes, 0);
    return {
      subject,
      minutes,
      hours: Math.round((minutes / 60) * 10) / 10,
      percent: totalMinutes > 0 ? Math.round((minutes / totalMinutes) * 100) : 0,
    };
  });

  return { totalMinutes, rows };
}

export interface TopStudiedChapter {
  chapterId: string;
  chapterName: string;
  subject: Class10Subject;
  totalMinutes: number;
  sessionsCount: number;
}

export function computeTopStudiedChapters(
  entries: StudyEntry[],
  limit: number = 5
): TopStudiedChapter[] {
  const map = new Map<string, TopStudiedChapter>();
  for (const e of entries) {
    const key = `${e.subject}::${e.chapterId || e.chapterName}`;
    const prev = map.get(key) ?? {
      chapterId: e.chapterId,
      chapterName: e.chapterName,
      subject: e.subject,
      totalMinutes: 0,
      sessionsCount: 0,
    };
    prev.totalMinutes += e.durationMinutes;
    prev.sessionsCount += 1;
    map.set(key, prev);
  }
  return Array.from(map.values())
    .sort((a, b) => b.totalMinutes - a.totalMinutes)
    .slice(0, limit);
}

export interface GroupedDateEntries {
  date: string;
  dateLabel: string;
  totalMinutes: number;
  entries: StudyEntry[];
}

export interface GroupedMonthEntries {
  monthKey: string;
  monthLabel: string;
  totalMinutes: number;
  days: GroupedDateEntries[];
}

export function groupEntriesByMonthAndDate(entries: StudyEntry[]): GroupedMonthEntries[] {
  const sorted = [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
  const monthMap = new Map<string, Map<string, StudyEntry[]>>();

  for (const entry of sorted) {
    const monthKey = entry.date.slice(0, 7);
    if (!monthMap.has(monthKey)) {
      monthMap.set(monthKey, new Map());
    }
    const dayMap = monthMap.get(monthKey)!;
    if (!dayMap.has(entry.date)) {
      dayMap.set(entry.date, []);
    }
    dayMap.get(entry.date)!.push(entry);
  }

  return Array.from(monthMap.entries()).map(([monthKey, dayMap]) => {
    const [yy, mm] = monthKey.split('-').map(Number);
    const monthDate = new Date(yy || 2026, (mm || 1) - 1, 1);
    const monthLabel = monthDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    const days: GroupedDateEntries[] = Array.from(dayMap.entries()).map(([date, list]) => {
      const [y, m, d] = date.split('-').map(Number);
      const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
      const dateLabel = dt.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
      return {
        date,
        dateLabel,
        totalMinutes: list.reduce((s, e) => s + e.durationMinutes, 0),
        entries: list,
      };
    });

    return {
      monthKey,
      monthLabel,
      totalMinutes: days.reduce((s, d) => s + d.totalMinutes, 0),
      days,
    };
  });
}
