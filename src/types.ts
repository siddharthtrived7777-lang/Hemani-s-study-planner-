export type Class10Subject =
  | 'English'
  | 'Science'
  | 'Mathematics'
  | 'Sanskrit'
  | 'Gujarati'
  | 'Social Science';

export type BoardType = 'NCERT' | 'GSEB';

export type StudyType =
  | 'Class'
  | 'Self Study'
  | 'Revision'
  | 'Papers'
  | 'Practice'
  | 'Analysis';

export type ConfidenceLevel = 'High' | 'Medium' | 'Low';

export type ChapterStatus = 'not_started' | 'in_progress' | 'mastered';

export type ExamType = 'Unit Test' | 'Pre-Board' | 'GSEB Board Exam' | 'Practice Test';

export type AppTab =
  | 'dashboard'
  | 'log'
  | 'roadmap'
  | 'revisions'
  | 'syllabus'
  | 'analytics'
  | 'exams'
  | 'search'
  | 'focus'
  | 'chapters';

export interface Chapter {
  id: string;
  name: string;
  subtitle?: string;
  subject: Class10Subject;
  unit: string;
  board: BoardType;
  order: number;
  isCustom?: boolean;
}

export interface StudyEntry {
  id: string;
  date: string;
  startTime?: string;
  endTime?: string;
  subject: Class10Subject;
  chapterId: string;
  chapterName: string;
  topic?: string;
  studyType: StudyType;
  durationMinutes: number;
  practiceSolved: number;
  practiceCorrect: number;
  practiceWrong: number;
  confidence: ConfidenceLevel;
  notes: string;
  createdAt: string;
}

export interface RevisionTask {
  id: string;
  chapterId: string;
  chapterName: string;
  subject: Class10Subject;
  intervalDays: number;
  dueDate: string;
  completed: boolean;
  completedDate?: string;
  sourceEntryId?: string;
  recallAccuracy?: number;
  priority?: 'High' | 'Standard' | 'Maintenance';
}

export interface SubjectExamMark {
  subject: Class10Subject;
  obtained: number;
  maxMarks: number;
}

export interface MistakeChapterRef {
  subject: Class10Subject;
  chapterId?: string;
  chapterName: string;
}

export interface ExamScorecard {
  id: string;
  title: string;
  examType: ExamType;
  date: string;
  achievedMarks?: number;
  maxMarks?: number;
  subjectMarks: SubjectExamMark[];
  weakChapters: string[];
  mistakeChapters?: MistakeChapterRef[];
  notes: string;
}

export interface RoadmapBlock {
  id?: string;
  subject: Class10Subject;
  chapter: string;
  chapterId?: string;
  activity: string;
  timeBlock?: string;
  minutes: number;
  tip: string;
  highYieldTopics?: string[];
  practiceGoalQs?: number;
  completed?: boolean;
}

export interface RoadmapDay {
  dayLabel: string;
  theme: string;
  totalMinutes: number;
  confidenceRule?: string;
  exitCriteria?: string[];
  blocks: RoadmapBlock[];
}

export interface RoadmapPlan {
  id: string;
  generatedAt: string;
  source: 'algorithmic' | 'ai';
  dailyHours: number;
  weeklyTargetHours?: number;
  schoolHoursNote?: string;
  weakSubjects: Class10Subject[];
  summary: string;
  strategyTips: string[];
  days: RoadmapDay[];
}

export interface FocusTask {
  id: string;
  title: string;
  subject: Class10Subject;
  chapterName?: string;
  targetMinutes: number;
  completed: boolean;
}

export interface TomorrowGoal {
  id: string;
  title: string;
  category: 'General' | Class10Subject;
  targetDate: string;
  completed: boolean;
  createdAt: string;
}

export interface StudyPlannerState {
  version: number;
  studentName: string;
  examName: string;
  examDate: string;
  dailyGoalMinutes: number;
  weeklyTargetHours: number;
  darkMode: boolean;
  chapters: Chapter[];
  chapterStatuses: Record<string, ChapterStatus>;
  entries: StudyEntry[];
  revisions: RevisionTask[];
  exams: ExamScorecard[];
  focusTasks: FocusTask[];
  tomorrowGoals: TomorrowGoal[];
  savedRoadmap: RoadmapPlan | null;
}

export interface SubjectMetadata {
  id: Class10Subject;
  label: string;
  nativeLabel?: string;
  scriptClass?: string;
  board: BoardType;
  hex: string;
  pastelBg: string;
  darkPastelBg: string;
  textClass: string;
  borderClass: string;
  badgeClass: string;
  ringClass: string;
  iconName: 'BookOpen' | 'FlaskConical' | 'Calculator' | 'Sparkles' | 'ScrollText' | 'Globe';
  shortLabel: string;
  letterBadge: string;
  timerTagline: string;
}
