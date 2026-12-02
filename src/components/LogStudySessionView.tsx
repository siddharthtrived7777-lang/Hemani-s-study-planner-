import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  Chapter,
  Class10Subject,
  ConfidenceLevel,
  StudyEntry,
  StudyType,
} from '../types';
import { STUDY_TYPES, SUBJECTS, SUBJECT_META, getTodayIso } from '../data/class10Data';
import {
  calculateDurationFromTimes,
  formatDurationVerbose,
  formatMinutes,
  groupEntriesByMonthAndDate,
} from '../utils/studyEngine';
import { PageHeader } from './PageHeader';
import { SubjectIcon, getChapterTextClass } from './SubjectIcon';

interface LogStudySessionViewProps {
  chapters: Chapter[];
  entries: StudyEntry[];
  examDate: string;
  todayIso: string;
  onUpdateExamDate: (newDate: string) => void;
  initialSubject?: Class10Subject;
  initialChapterId?: string;
  onSaveSession: (
    entry: Omit<StudyEntry, 'id' | 'createdAt'>,
    options: { scheduleRevisions: boolean }
  ) => void;
  onDeleteEntry: (entryId: string) => void;
}

interface PersistedTimerState {
  status: 'idle' | 'running' | 'paused';
  subject: Class10Subject;
  studyType: StudyType;
  chapterId: string;
  accumulatedMs: number;
  segmentStartMs: number | null;
  startClockHHMM: string | null;
  muted: boolean;
}

const TIMER_STORAGE_KEY = 'hemani_live_timer_v1';

function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function shiftTimeHHMM(baseHHMM: string, deltaMinutes: number): string {
  const [h, m] = baseHHMM.split(':').map(Number);
  const total = (((h || 0) * 60 + (m || 0) + deltaMinutes) % (24 * 60) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function loadTimerState(fallbackSubject: Class10Subject): PersistedTimerState {
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) {
      return {
        status: 'idle',
        subject: fallbackSubject,
        studyType: 'Self Study',
        chapterId: '',
        accumulatedMs: 0,
        segmentStartMs: null,
        startClockHHMM: null,
        muted: false,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;
    return {
      status:
        parsed.status === 'running' || parsed.status === 'paused' ? parsed.status : 'idle',
      subject: SUBJECTS.includes(parsed.subject as Class10Subject)
        ? (parsed.subject as Class10Subject)
        : fallbackSubject,
      studyType: STUDY_TYPES.includes(parsed.studyType as StudyType)
        ? (parsed.studyType as StudyType)
        : 'Self Study',
      chapterId: typeof parsed.chapterId === 'string' ? parsed.chapterId : '',
      accumulatedMs: Number(parsed.accumulatedMs) || 0,
      segmentStartMs: typeof parsed.segmentStartMs === 'number' ? parsed.segmentStartMs : null,
      startClockHHMM: typeof parsed.startClockHHMM === 'string' ? parsed.startClockHHMM : null,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return {
      status: 'idle',
      subject: fallbackSubject,
      studyType: 'Self Study',
      chapterId: '',
      accumulatedMs: 0,
      segmentStartMs: null,
      startClockHHMM: null,
      muted: false,
    };
  }
}

function playBeep(muted: boolean) {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 660;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
  } catch {
    // Ignore audio context restriction
  }
}

const CONFIDENCE_OPTIONS: Array<{
  level: ConfidenceLevel;
  desc: string;
  activeClass: string;
}> = [
  {
    level: 'High',
    desc: 'Clear concepts — confident for board exam questions',
    activeClass: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    level: 'Medium',
    desc: 'Understood basics — needs one more practice round',
    activeClass: 'bg-amber-500 text-white border-amber-500',
  },
  {
    level: 'Low',
    desc: 'Tricky chapter — prioritize in spaced revisions',
    activeClass: 'bg-rose-600 text-white border-rose-600',
  },
];

export const LogStudySessionView: React.FC<LogStudySessionViewProps> = ({
  chapters,
  entries,
  examDate,
  todayIso,
  onUpdateExamDate,
  initialSubject,
  initialChapterId,
  onSaveSession,
  onDeleteEntry,
}) => {
  const [entryMode, setEntryMode] = useState<'manual' | 'timer'>(() => {
    const saved = loadTimerState(initialSubject ?? 'Mathematics');
    return saved.status !== 'idle' ? 'timer' : 'manual';
  });

  // ==================== MANUAL ENTRY STATE ====================
  const [subject, setSubject] = useState<Class10Subject>(initialSubject ?? 'Mathematics');
  const [studyType, setStudyType] = useState<StudyType>('Self Study');
  const [date, setDate] = useState<string>(getTodayIso());
  const [startTime, setStartTime] = useState<string>(() => shiftTimeHHMM(getCurrentTimeHHMM(), -45));
  const [endTime, setEndTime] = useState<string>(() => getCurrentTimeHHMM());

  const [chapterQuery, setChapterQuery] = useState('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(initialChapterId ?? '');
  const [chapterListOpen, setChapterListOpen] = useState(false);

  const [topic, setTopic] = useState('');
  const [practiceSolved, setPracticeSolved] = useState('0');
  const [practiceCorrect, setPracticeCorrect] = useState('0');
  const [practiceWrong, setPracticeWrong] = useState('0');
  const [confidence, setConfidence] = useState<ConfidenceLevel>('Medium');
  const [notes, setNotes] = useState('');
  const [scheduleRevisions, setScheduleRevisions] = useState(true);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Recent Logs Filter & Drill-down Accordion State (Month -> Date -> Sessions)
  const [logFilter, setLogFilter] = useState<'All' | Class10Subject>('All');
  const [expandedMonths, setExpandedMonths] = useState<Record<string, boolean>>({});
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});

  // ==================== LIVE DIGITAL TIMER STATE (TIMESTAMP-PERSISTENT) ====================
  const [timer, setTimer] = useState<PersistedTimerState>(() =>
    loadTimerState(initialSubject ?? 'Mathematics')
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const timerCardRef = useRef<HTMLDivElement>(null);

  // ==================== STOP & LOG MODAL STATE ====================
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [modalHours, setModalHours] = useState('0');
  const [modalMins, setModalMins] = useState('1');
  const [modalStartTime, setModalStartTime] = useState('');
  const [modalEndTime, setModalEndTime] = useState('');
  const [modalSubject, setModalSubject] = useState<Class10Subject>('Mathematics');
  const [modalStudyType, setModalStudyType] = useState<StudyType>('Self Study');
  const [modalChapterId, setModalChapterId] = useState('');
  const [modalTopic, setModalTopic] = useState('Live Study Session Review');
  const [modalSolved, setModalSolved] = useState('0');
  const [modalCorrect, setModalCorrect] = useState('0');
  const [modalWrong, setModalWrong] = useState('0');
  const [modalConfidence, setModalConfidence] = useState<ConfidenceLevel>('Medium');
  const [modalNotes, setModalNotes] = useState('');
  const [modalScheduleRevs, setModalScheduleRevs] = useState(true);
  const [modalError, setModalError] = useState<string | null>(null);

  // Persist timer state automatically
  useEffect(() => {
    try {
      window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timer));
    } catch {
      // Ignore storage errors
    }
  }, [timer]);

  // High-precision display tick driven by Date.now()
  useEffect(() => {
    if (timer.status !== 'running') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    const onVisibility = () => setNowMs(Date.now());
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [timer.status]);

  const pureElapsedMs = useMemo(() => {
    if (timer.status === 'running' && timer.segmentStartMs !== null) {
      return Math.max(0, timer.accumulatedMs + (nowMs - timer.segmentStartMs));
    }
    return Math.max(0, timer.accumulatedMs);
  }, [timer.accumulatedMs, timer.segmentStartMs, timer.status, nowMs]);

  const pureTotalSeconds = Math.floor(pureElapsedMs / 1000);
  const displayHH = Math.floor(pureTotalSeconds / 3600);
  const displayMM = Math.floor((pureTotalSeconds % 3600) / 60);
  const displaySS = pureTotalSeconds % 60;

  const toggleMonth = (monthKey: string) => {
    setExpandedMonths((prev) => ({ ...prev, [monthKey]: !prev[monthKey] }));
  };

  const toggleDate = (dateKey: string) => {
    setExpandedDates((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }));
  };

  const subjectChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.subject === subject)
        .sort((a, b) => a.order - b.order),
    [chapters, subject]
  );

  const timerSubjectChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.subject === timer.subject)
        .sort((a, b) => a.order - b.order),
    [chapters, timer.subject]
  );

  const modalSubjectChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.subject === modalSubject)
        .sort((a, b) => a.order - b.order),
    [chapters, modalSubject]
  );

  // Sync incoming pre-fill
  useEffect(() => {
    if (initialSubject) {
      setSubject(initialSubject);
    }
  }, [initialSubject]);

  useEffect(() => {
    if (initialChapterId) {
      const found = chapters.find((c) => c.id === initialChapterId);
      if (found) {
        setSubject(found.subject);
        setSelectedChapterId(found.id);
        setChapterQuery(found.name);
      }
    }
  }, [initialChapterId, chapters]);

  useEffect(() => {
    const stillValid = subjectChapters.some((c) => c.id === selectedChapterId);
    if (!stillValid) {
      const first = subjectChapters[0];
      setSelectedChapterId(first?.id ?? '');
      setChapterQuery(first?.name ?? '');
    }
  }, [subject, subjectChapters, selectedChapterId]);

  // Keep timer chapter valid when switching timer subject
  useEffect(() => {
    if (timer.chapterId && !timerSubjectChapters.some((c) => c.id === timer.chapterId)) {
      setTimer((prev) => ({ ...prev, chapterId: '' }));
    }
  }, [timer.subject, timer.chapterId, timerSubjectChapters]);

  // Timer Actions
  const handleStartTimer = () => {
    const now = Date.now();
    playBeep(timer.muted);
    setNowMs(now);
    setTimer((prev) => ({
      ...prev,
      status: 'running',
      segmentStartMs: now,
      startClockHHMM: prev.startClockHHMM ?? getCurrentTimeHHMM(),
    }));
  };

  const handlePauseTimer = () => {
    const now = Date.now();
    playBeep(timer.muted);
    setTimer((prev) => {
      const added =
        prev.status === 'running' && prev.segmentStartMs !== null
          ? Math.max(0, now - prev.segmentStartMs)
          : 0;
      return {
        ...prev,
        status: 'paused',
        accumulatedMs: prev.accumulatedMs + added,
        segmentStartMs: null,
      };
    });
  };

  const handleResetTimer = () => {
    setTimer((prev) => ({
      ...prev,
      status: 'idle',
      accumulatedMs: 0,
      segmentStartMs: null,
      startClockHHMM: null,
    }));
  };

  const handleStopAndOpenModal = () => {
    const now = Date.now();
    const finalMs =
      timer.status === 'running' && timer.segmentStartMs !== null
        ? timer.accumulatedMs + Math.max(0, now - timer.segmentStartMs)
        : timer.accumulatedMs;

    // Pause timer cleanly while keeping captured duration if user closes with X
    setTimer((prev) => ({
      ...prev,
      status: 'paused',
      accumulatedMs: finalMs,
      segmentStartMs: null,
    }));

    const pureMins = Math.max(1, Math.round(finalMs / 60000));
    const endHHMM = getCurrentTimeHHMM();
    const startHHMM = timer.startClockHHMM ?? shiftTimeHHMM(endHHMM, -pureMins);

    setModalHours(String(Math.floor(pureMins / 60)));
    setModalMins(String(pureMins % 60));
    setModalStartTime(startHHMM);
    setModalEndTime(endHHMM);
    setModalSubject(timer.subject);
    setModalStudyType(timer.studyType);
    setModalChapterId(timer.chapterId || '');
    setModalTopic('Live Study Session Review');
    setModalSolved('0');
    setModalCorrect('0');
    setModalWrong('0');
    setModalConfidence('Medium');
    setModalNotes('');
    setModalScheduleRevs(true);
    setModalError(null);
    setShowFinishModal(true);
  };

  const adjustModalDuration = (deltaMins: number) => {
    const currentTotal = Math.max(0, (Number(modalHours) || 0) * 60 + (Number(modalMins) || 0));
    const next = Math.max(1, currentTotal + deltaMins);
    setModalHours(String(Math.floor(next / 60)));
    setModalMins(String(next % 60));
  };

  const handleModalAutoCalcFromTimes = () => {
    const mins = calculateDurationFromTimes(modalStartTime, modalEndTime);
    const safe = Math.max(1, mins);
    setModalHours(String(Math.floor(safe / 60)));
    setModalMins(String(safe % 60));
  };

  const handleSaveFinishedTimerSession = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const totalMins = (Number(modalHours) || 0) * 60 + (Number(modalMins) || 0);
    if (totalMins <= 0) {
      setModalError('Studied duration must be at least 1 minute.');
      return;
    }

    const ch = modalSubjectChapters.find((c) => c.id === modalChapterId);
    if (!ch) {
      setModalError('Please select a chapter (Syllabus Match) before saving.');
      return;
    }

    const sNum = Math.max(0, Number(modalSolved) || 0);
    const cNum = Math.max(0, Number(modalCorrect) || 0);
    const wNum = Math.max(0, Number(modalWrong) || 0);
    if (cNum + wNum > sNum) {
      setModalError('Correct + Wrong questions cannot exceed Solved.');
      return;
    }

    const today = getTodayIso();
    onSaveSession(
      {
        date: today,
        startTime: modalStartTime || undefined,
        endTime: modalEndTime || undefined,
        subject: modalSubject,
        chapterId: ch.id,
        chapterName: ch.name,
        topic: modalTopic.trim() || 'Live Study Session Review',
        studyType: modalStudyType,
        durationMinutes: totalMins,
        practiceSolved: sNum,
        practiceCorrect: cNum,
        practiceWrong: wNum,
        confidence: modalConfidence,
        notes: modalNotes.trim(),
      },
      { scheduleRevisions: modalScheduleRevs }
    );

    // Reset timer only on successful save
    handleResetTimer();
    setShowFinishModal(false);
    setExpandedMonths((prev) => ({ ...prev, [today.slice(0, 7)]: true }));
    setExpandedDates((prev) => ({ ...prev, [today]: true }));
    setSavedBanner(
      `Saved ${formatMinutes(totalMins)} of ${modalSubject} (${ch.name}) from Live Digital Timer!`
    );
    window.setTimeout(() => setSavedBanner(null), 4000);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && timerCardRef.current) {
        await timerCardRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  // Manual Entry helpers
  const filteredChapters = useMemo(() => {
    const q = chapterQuery.trim().toLowerCase();
    if (!q) return subjectChapters;
    return subjectChapters.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.subtitle && c.subtitle.toLowerCase().includes(q)) ||
        c.unit.toLowerCase().includes(q)
    );
  }, [subjectChapters, chapterQuery]);

  const selectedChapter = useMemo(
    () => subjectChapters.find((c) => c.id === selectedChapterId) ?? null,
    [subjectChapters, selectedChapterId]
  );

  const calculatedMinutes = useMemo(
    () => calculateDurationFromTimes(startTime, endTime),
    [startTime, endTime]
  );

  const solvedNum = Math.max(0, Number(practiceSolved) || 0);
  const correctNum = Math.max(0, Number(practiceCorrect) || 0);
  const wrongNum = Math.max(0, Number(practiceWrong) || 0);
  const accuracy = solvedNum > 0 ? Math.round((correctNum / solvedNum) * 100) : null;

  const handleSolvedChange = (val: string) => {
    setPracticeSolved(val);
    const s = Math.max(0, Number(val) || 0);
    const c = Math.min(s, Math.max(0, Number(practiceCorrect) || 0));
    setPracticeWrong(String(Math.max(0, s - c)));
  };

  const handleCorrectChange = (val: string) => {
    setPracticeCorrect(val);
    const s = Math.max(0, Number(practiceSolved) || 0);
    const c = Math.max(0, Number(val) || 0);
    if (s >= c) {
      setPracticeWrong(String(s - c));
    } else {
      setPracticeSolved(String(c));
      setPracticeWrong('0');
    }
  };

  const handleWrongChange = (val: string) => {
    setPracticeWrong(val);
    const w = Math.max(0, Number(val) || 0);
    const c = Math.max(0, Number(practiceCorrect) || 0);
    setPracticeSolved(String(c + w));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (calculatedMinutes <= 0) {
      setErrorMsg('Please set a valid Start Time and End Time so duration is at least 1 minute.');
      return;
    }

    if (correctNum + wrongNum > solvedNum) {
      setErrorMsg('Correct + Wrong practice questions cannot exceed Total Solved.');
      return;
    }

    const chapterObj = selectedChapter ?? filteredChapters[0] ?? subjectChapters[0];
    if (!chapterObj) {
      setErrorMsg('Please select a chapter for this subject.');
      return;
    }

    onSaveSession(
      {
        date,
        startTime,
        endTime,
        subject,
        chapterId: chapterObj.id,
        chapterName: chapterObj.name,
        topic: topic.trim() || undefined,
        studyType,
        durationMinutes: calculatedMinutes,
        practiceSolved: solvedNum,
        practiceCorrect: correctNum,
        practiceWrong: wrongNum,
        confidence,
        notes: notes.trim(),
      },
      { scheduleRevisions }
    );

    setTopic('');
    setPracticeSolved('0');
    setPracticeCorrect('0');
    setPracticeWrong('0');
    setNotes('');
    const savedMonthKey = date.slice(0, 7);
    setExpandedMonths((prev) => ({ ...prev, [savedMonthKey]: true }));
    setExpandedDates((prev) => ({ ...prev, [date]: true }));
    setSavedBanner(
      `Saved ${formatMinutes(calculatedMinutes)} of ${subject} (${chapterObj.name}) & updated syllabus status!`
    );
    window.setTimeout(() => setSavedBanner(null), 3500);
  };

  const filteredLogs = useMemo(
    () => (logFilter === 'All' ? entries : entries.filter((e) => e.subject === logFilter)),
    [entries, logFilter]
  );

  const groupedLogs = useMemo(() => groupEntriesByMonthAndDate(filteredLogs), [filteredLogs]);

  const loggedCountBySubject = useMemo(() => {
    const counts: Record<Class10Subject, number> = {
      English: 0,
      Science: 0,
      Mathematics: 0,
      Sanskrit: 0,
      Gujarati: 0,
      'Social Science': 0,
    };
    for (const e of entries) {
      counts[e.subject] += 1;
    }
    return counts;
  }, [entries]);

  // Circular SVG clock dial math (60-minute loop arc + 60 tick marks)
  const activeTimerMeta = SUBJECT_META[timer.subject];
  const dialRadius = 114;
  const dialCircumference = 2 * Math.PI * dialRadius;
  const secondsInHour = pureTotalSeconds % 3600;
  const dialFraction =
    timer.status === 'idle' && pureTotalSeconds === 0
      ? 0
      : Math.max(0.02, secondsInHour / 3600);
  const dialOffset = dialCircumference * (1 - dialFraction);

  const modalSolvedNum = Math.max(0, Number(modalSolved) || 0);
  const modalCorrectNum = Math.max(0, Number(modalCorrect) || 0);
  const modalAcc =
    modalSolvedNum > 0 ? Math.round((modalCorrectNum / modalSolvedNum) * 100) : 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      <PageHeader
        title="Log Study Session"
        subtitle="Record Class 10 study sessions, track practice accuracy & schedule spaced revisions"
        examDate={examDate}
        todayIso={todayIso}
        onUpdateExamDate={onUpdateExamDate}
      />

      {savedBanner && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* TOP TOGGLE: Manual Entry | Live Digital Timer (LIVE badge) */}
      <div
        className="grid grid-cols-2 p-1.5 rounded-2xl bg-slate-200/80 dark:bg-slate-800 gap-1.5 max-w-xl"
        role="tablist"
        aria-label="Session entry mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={entryMode === 'manual'}
          onClick={() => setEntryMode('manual')}
          className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-all ${
            entryMode === 'manual'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Manual Entry
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={entryMode === 'timer'}
          onClick={() => setEntryMode('timer')}
          className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all ${
            entryMode === 'timer'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span>Live Digital Timer</span>
          <span className="px-1.5 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-extrabold tracking-wider uppercase">
            LIVE
          </span>
        </button>
      </div>

      {/* ==================== MODE A: IMMERSIVE LIVE DIGITAL TIMER ==================== */}
      {entryMode === 'timer' && (
        <div className="space-y-5">
          <section
            ref={timerCardRef}
            className="rounded-3xl bg-gradient-to-br from-indigo-950 via-indigo-900 to-purple-950 text-white p-5 sm:p-7 shadow-xl border border-indigo-700/40 space-y-6"
          >
            {/* Top Row: ACTIVE SUBJECT + Study Type + Mute + Fullscreen */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="space-y-2">
                <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-indigo-200/80">
                  ACTIVE SUBJECT:
                </span>
                <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5">
                  {SUBJECTS.map((sub) => {
                    const meta = SUBJECT_META[sub];
                    const active = timer.subject === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setTimer((prev) => ({ ...prev, subject: sub }))}
                        style={active ? { backgroundColor: meta.hex, borderColor: meta.hex } : undefined}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                          active
                            ? 'text-white shadow-md scale-[1.02]'
                            : 'bg-white/5 border-white/15 text-indigo-100 hover:bg-white/10'
                        }`}
                      >
                        <SubjectIcon subject={sub} className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2 self-start lg:self-end">
                <label htmlFor="timer-study-type" className="sr-only">
                  Timer Study Type
                </label>
                <select
                  id="timer-study-type"
                  value={timer.studyType}
                  onChange={(e) =>
                    setTimer((prev) => ({ ...prev, studyType: e.target.value as StudyType }))
                  }
                  className="h-10 px-3 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-teal-400"
                >
                  {STUDY_TYPES.map((t) => (
                    <option key={t} value={t} className="text-slate-900">
                      {t}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setTimer((prev) => ({ ...prev, muted: !prev.muted }))}
                  aria-label={timer.muted ? 'Unmute timer sound' : 'Mute timer sound'}
                  className="h-10 w-10 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-center text-indigo-100 transition-colors"
                >
                  {timer.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen timer' : 'Fullscreen timer'}
                  className="h-10 w-10 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-center text-indigo-100 transition-colors"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Chapter (Syllabus Match) Dropdown */}
            <div className="max-w-lg mx-auto space-y-1.5">
              <label
                htmlFor="timer-chapter-select"
                className="block text-[10px] font-extrabold uppercase tracking-[0.15em] text-indigo-200/80 text-center"
              >
                CHAPTER (SYLLABUS MATCH)
              </label>
              <select
                id="timer-chapter-select"
                value={timer.chapterId}
                onChange={(e) => setTimer((prev) => ({ ...prev, chapterId: e.target.value }))}
                className={`w-full h-11 px-3.5 rounded-xl bg-white/10 border border-white/20 text-sm text-white focus:outline-none focus:ring-2 focus:ring-teal-400 ${getChapterTextClass(
                  timer.subject
                )}`}
              >
                <option value="" className="text-slate-900">
                  — Select {timer.subject} chapter (optional before starting) —
                </option>
                {timerSubjectChapters.map((ch) => (
                  <option key={ch.id} value={ch.id} className="text-slate-900">
                    {ch.order}. {ch.name} ({ch.unit})
                  </option>
                ))}
              </select>
            </div>

            {/* Circular Clock Dial with 60 Ticks & Subject-Coloured Progress Arc */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 260 260">
                  {/* 60 Tick Marks */}
                  {Array.from({ length: 60 }).map((_, idx) => {
                    const angle = (idx * 6 * Math.PI) / 180;
                    const isMajor = idx % 5 === 0;
                    const r1 = isMajor ? 119 : 122;
                    const r2 = 127;
                    const x1 = 130 + r1 * Math.cos(angle);
                    const y1 = 130 + r1 * Math.sin(angle);
                    const x2 = 130 + r2 * Math.cos(angle);
                    const y2 = 130 + r2 * Math.sin(angle);
                    return (
                      <line
                        key={idx}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={isMajor ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.18)'}
                        strokeWidth={isMajor ? 2 : 1}
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {/* Background Track */}
                  <circle
                    cx="130"
                    cy="130"
                    r={dialRadius}
                    fill="rgba(15, 23, 42, 0.35)"
                    stroke="rgba(255, 255, 255, 0.12)"
                    strokeWidth="6"
                  />

                  {/* Active Subject Progress Arc */}
                  <circle
                    cx="130"
                    cy="130"
                    r={dialRadius}
                    fill="none"
                    stroke={activeTimerMeta.hex}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={dialCircumference}
                    strokeDashoffset={dialOffset}
                    className="transition-all duration-300"
                  />
                </svg>

                {/* Center Readout */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                  <div
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold text-white mb-2"
                    style={{ backgroundColor: `${activeTimerMeta.hex}CC` }}
                  >
                    <SubjectIcon subject={timer.subject} className="w-3.5 h-3.5" />
                    <span>{activeTimerMeta.label}</span>
                  </div>

                  <div className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums text-white">
                    {String(displayHH).padStart(2, '0')}
                    <span className="opacity-50 mx-0.5">:</span>
                    {String(displayMM).padStart(2, '0')}
                    <span className="opacity-50 mx-0.5">:</span>
                    <span style={{ color: activeTimerMeta.hex === '#2563EB' ? '#60A5FA' : activeTimerMeta.hex === '#9333EA' ? '#C084FC' : '#2DD4BF' }}>
                      {String(displaySS).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="mt-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-indigo-200">
                    {timer.status === 'running'
                      ? 'ACTIVE STUDIED TIME'
                      : timer.status === 'paused'
                      ? 'ON BREAK (PAUSED)'
                      : 'READY TO STUDY'}
                  </div>
                </div>
              </div>

              {/* Subject Themed Tagline */}
              <p
                className={`mt-3 text-xs sm:text-sm font-semibold text-indigo-100/90 text-center ${
                  activeTimerMeta.scriptClass ?? ''
                }`}
              >
                {activeTimerMeta.timerTagline}
              </p>
            </div>

            {/* Timer Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {timer.status === 'idle' ? (
                <button
                  type="button"
                  onClick={handleStartTimer}
                  style={{ backgroundColor: activeTimerMeta.hex }}
                  className="min-h-[50px] px-7 py-3 rounded-2xl text-white text-sm sm:text-base font-extrabold inline-flex items-center gap-2.5 shadow-lg hover:brightness-110 transition-all"
                >
                  <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                  Start {activeTimerMeta.label} Study Session
                </button>
              ) : (
                <>
                  {timer.status === 'running' ? (
                    <button
                      type="button"
                      onClick={handlePauseTimer}
                      className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold inline-flex items-center gap-2 shadow-md transition-colors"
                    >
                      <Pause className="w-4 h-4" aria-hidden="true" />
                      Take a Break (Pause)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartTimer}
                      className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold inline-flex items-center gap-2 shadow-md transition-colors"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      Resume Session
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleStopAndOpenModal}
                    className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-md transition-colors"
                  >
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                    Stop &amp; Log Session
                  </button>

                  <button
                    type="button"
                    onClick={handleResetTimer}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-indigo-100 text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    Reset
                  </button>
                </>
              )}
            </div>

            {/* Footer Note */}
            <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-indigo-200/85">
              <span>
                Active Study Mode: <strong className="text-white">{timer.studyType}</strong>. Breaks
                are automatically deducted to calculate pure study time.
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-bold text-teal-300 self-start sm:self-auto shrink-0">
                Unlimited Digital Timer • Auto Break Detection
              </span>
            </div>
          </section>

          {/* 6 Subject Logged Count Cards below Timer */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SUBJECTS.map((sub) => {
              const meta = SUBJECT_META[sub];
              const isSelected = timer.subject === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setTimer((prev) => ({ ...prev, subject: sub }))}
                  className={`p-3.5 rounded-2xl border text-left flex items-center justify-between gap-2.5 transition-all ${
                    isSelected
                      ? 'bg-white dark:bg-slate-900 shadow-sm ring-2'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                  style={isSelected ? { borderColor: meta.hex } : undefined}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: meta.hex }}
                    >
                      <SubjectIcon subject={sub} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {meta.label}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {loggedCountBySubject[sub]} Logged
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== MODE B: MANUAL ENTRY FORM ==================== */}
      {entryMode === 'manual' && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-2xs space-y-5 max-w-3xl"
        >
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          {/* SUBJECT CHIPS: 6 chips wrapping into 2 rows of 3 on phone */}
          <div>
            <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              SUBJECT
            </span>
            <div className="grid grid-cols-3 gap-2">
              {SUBJECTS.map((sub) => {
                const meta = SUBJECT_META[sub];
                const active = subject === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => {
                      setSubject(sub);
                      setChapterListOpen(false);
                    }}
                    style={active ? { backgroundColor: meta.hex, borderColor: meta.hex } : undefined}
                    className={`min-h-[54px] px-2 py-2 rounded-xl border text-center flex flex-col items-center justify-center gap-0.5 transition-all ${
                      active
                        ? 'text-white shadow-sm'
                        : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <SubjectIcon subject={sub} className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[11px] sm:text-xs font-bold leading-tight">
                      {meta.label}
                    </span>
                    {meta.nativeLabel && (
                      <span
                        className={`text-[10px] sm:text-[11px] leading-tight ${
                          active ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
                        } ${meta.scriptClass ?? ''}`}
                      >
                        {meta.nativeLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* STUDY TYPE DROPDOWN */}
          <div>
            <label
              htmlFor="log-study-type"
              className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
            >
              STUDY TYPE
            </label>
            <select
              id="log-study-type"
              value={studyType}
              onChange={(e) => setStudyType(e.target.value as StudyType)}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {STUDY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {/* DATE, START TIME, END TIME & DASHED "Live Calculated Duration" BOX */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="log-date"
                  className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                >
                  DATE
                </label>
                <input
                  id="log-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label
                  htmlFor="log-start-time"
                  className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                >
                  START TIME
                </label>
                <input
                  id="log-start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label
                  htmlFor="log-end-time"
                  className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                >
                  END TIME
                </label>
                <input
                  id="log-end-time"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="rounded-xl border-2 border-dashed border-teal-300 dark:border-teal-700/80 bg-teal-50/60 dark:bg-teal-950/25 px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-teal-800 dark:text-teal-300">
                <Clock className="w-4 h-4" aria-hidden="true" />
                <span>Live Calculated Duration</span>
              </div>
              <span className="text-sm font-extrabold text-teal-900 dark:text-teal-200 tabular-nums">
                {formatDurationVerbose(calculatedMinutes)}
              </span>
            </div>
          </div>

          {/* CHAPTER (SYLLABUS MATCH) SEARCH BOX */}
          <div className="space-y-2">
            <label
              htmlFor="log-chapter-search"
              className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              CHAPTER (SYLLABUS MATCH)
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="log-chapter-search"
                type="text"
                value={chapterQuery}
                onFocus={() => setChapterListOpen(true)}
                onChange={(e) => {
                  setChapterQuery(e.target.value);
                  setChapterListOpen(true);
                }}
                placeholder={
                  subject === 'Gujarati'
                    ? 'Search Gujarati chapter (e.g. મોરલી, શરણાઈના સૂર)...'
                    : subject === 'Sanskrit'
                    ? 'Search Sanskrit chapter (e.g. सं वदध्वम्, स्वस्थवृत्तम्)...'
                    : `Search ${subject} chapters...`
                }
                className={`w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500 ${getChapterTextClass(
                  subject
                )}`}
              />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredChapters.length === 0 ? (
                <div className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
                  No matching {subject} chapters found. Try another keyword or add it in Manage
                  Chapters.
                </div>
              ) : (
                (chapterListOpen ? filteredChapters : filteredChapters.slice(0, 6)).map((ch) => {
                  const isSelected = ch.id === selectedChapterId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setSelectedChapterId(ch.id);
                        setChapterQuery(ch.name);
                        setChapterListOpen(false);
                      }}
                      className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-200'
                          : 'hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold truncate ${getChapterTextClass(
                            subject
                          )}`}
                        >
                          {ch.order}. {ch.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {ch.unit} · {ch.board}
                        </div>
                      </div>
                      {isSelected && (
                        <Check
                          className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* SPECIFIC TOPIC / SUB-CONCEPT */}
          <div>
            <label
              htmlFor="log-topic"
              className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
            >
              SPECIFIC TOPIC / SUB-CONCEPT
            </label>
            <textarea
              id="log-topic"
              rows={2}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Quadratic formula, Ohm's law, Sandhi rules, Gujarati Samas, Map work"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* PRACTICE QUESTIONS & ACCURACY TRACKER */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Practice Questions &amp; Accuracy Tracker
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-200 tabular-nums">
                {accuracy !== null ? `${accuracy}% Accuracy` : '0% Accuracy'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="log-solved"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  SOLVED
                </label>
                <input
                  id="log-solved"
                  type="number"
                  min={0}
                  max={500}
                  value={practiceSolved}
                  onChange={(e) => handleSolvedChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="log-correct"
                  className="block text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1"
                >
                  CORRECT
                </label>
                <input
                  id="log-correct"
                  type="number"
                  min={0}
                  max={500}
                  value={practiceCorrect}
                  onChange={(e) => handleCorrectChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="log-wrong"
                  className="block text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-1"
                >
                  WRONG
                </label>
                <input
                  id="log-wrong"
                  type="number"
                  min={0}
                  max={500}
                  value={practiceWrong}
                  onChange={(e) => handleWrongChange(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-rose-700 dark:text-rose-300 tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* CONFIDENCE LEVEL */}
          <div>
            <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              CONFIDENCE LEVEL
            </span>
            <div className="flex flex-col gap-2">
              {CONFIDENCE_OPTIONS.map((opt) => {
                const active = confidence === opt.level;
                return (
                  <button
                    key={opt.level}
                    type="button"
                    onClick={() => setConfidence(opt.level)}
                    className={`min-h-[46px] px-4 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                      active
                        ? opt.activeClass
                        : 'bg-slate-50/70 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{opt.level}</div>
                      <div
                        className={`text-xs ${
                          active ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {opt.desc}
                      </div>
                    </div>
                    {active && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* NOTES & IMPORTANT MISTAKES */}
          <div>
            <label
              htmlFor="log-notes"
              className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
            >
              NOTES &amp; IMPORTANT MISTAKES
            </label>
            <textarea
              id="log-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write key steps to remember, calculation slips, diagram labels, or grammar rules to revise..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* ADD TO SPACED REVISION TOGGLE */}
          <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-sm font-bold text-indigo-950 dark:text-indigo-100">
                <Sparkles
                  className="w-4 h-4 text-indigo-600 dark:text-indigo-400"
                  aria-hidden="true"
                />
                <span>Add this session to Spaced Revision?</span>
              </div>
              <p className="text-xs text-indigo-800/80 dark:text-indigo-300/80">
                Automatically schedules Day 1, 3, 5, 7, 14, 21 &amp; 30 revision reminders.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={scheduleRevisions}
              aria-label="Add this session to Spaced Revision"
              onClick={() => setScheduleRevisions((v) => !v)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                scheduleRevisions ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  scheduleRevisions ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* SUBMIT BUTTON */}
          <button
            type="submit"
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            Save Study Session &amp; Update Syllabus Status
          </button>
        </form>
      )}

      {/* ==================== RECENT STUDY SESSION LOGS (Month -> Date -> Sessions Drill-Down) ==================== */}
      <section className="space-y-4 max-w-3xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            RECENT STUDY SESSION LOGS ({filteredLogs.length})
          </h2>
        </div>

        {/* Horizontally scrollable filter chips: All + 6 Subjects */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 -mx-1 px-1">
          <button
            type="button"
            onClick={() => setLogFilter('All')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border transition-colors ${
              logFilter === 'All'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            All
          </button>
          {SUBJECTS.map((sub) => {
            const meta = SUBJECT_META[sub];
            const active = logFilter === sub;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => setLogFilter(sub)}
                style={active ? { backgroundColor: meta.hex, borderColor: meta.hex } : undefined}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <SubjectIcon subject={sub} className="w-3.5 h-3.5" />
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        {groupedLogs.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            No study sessions found for this filter yet.
          </div>
        ) : (
          <div className="space-y-3">
            {groupedLogs.map((monthGroup) => {
              const isMonthOpen = Boolean(expandedMonths[monthGroup.monthKey]);
              const monthSessionCount = monthGroup.days.reduce(
                (sum, d) => sum + d.entries.length,
                0
              );

              return (
                <div
                  key={monthGroup.monthKey}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs"
                >
                  {/* Level 1: Month Row */}
                  <button
                    type="button"
                    aria-expanded={isMonthOpen}
                    onClick={() => toggleMonth(monthGroup.monthKey)}
                    className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                        <Calendar className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {monthGroup.monthLabel}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {monthGroup.days.length}{' '}
                          {monthGroup.days.length === 1 ? 'day' : 'days'} · {monthSessionCount}{' '}
                          {monthSessionCount === 1 ? 'session' : 'sessions'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950/50 text-xs font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                        {formatMinutes(monthGroup.totalMinutes)}
                      </span>
                      {isMonthOpen ? (
                        <ChevronDown
                          className="w-4 h-4 text-slate-500 dark:text-slate-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronRight
                          className="w-4 h-4 text-slate-500 dark:text-slate-400"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  </button>

                  {/* Level 2: Dates inside clicked Month */}
                  {isMonthOpen && (
                    <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-2.5">
                      {monthGroup.days.map((dayGroup) => {
                        const isDateOpen = Boolean(expandedDates[dayGroup.date]);

                        return (
                          <div
                            key={dayGroup.date}
                            className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden"
                          >
                            <button
                              type="button"
                              aria-expanded={isDateOpen}
                              onClick={() => toggleDate(dayGroup.date)}
                              className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isDateOpen ? (
                                  <ChevronDown
                                    className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <ChevronRight
                                    className="w-4 h-4 text-slate-400 shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                                    {dayGroup.dateLabel}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                    {dayGroup.entries.length}{' '}
                                    {dayGroup.entries.length === 1 ? 'session' : 'sessions'}
                                  </div>
                                </div>
                              </div>

                              <span className="text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
                                {formatMinutes(dayGroup.totalMinutes)}
                              </span>
                            </button>

                            {/* Level 3: Study Session Logs for clicked Date */}
                            {isDateOpen && (
                              <ul className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                                {dayGroup.entries.map((entry) => {
                                  const meta = SUBJECT_META[entry.subject];
                                  const acc =
                                    entry.practiceSolved > 0
                                      ? Math.round(
                                          (entry.practiceCorrect / entry.practiceSolved) * 100
                                        )
                                      : null;
                                  return (
                                    <li
                                      key={entry.id}
                                      className="p-4 flex items-start justify-between gap-3"
                                    >
                                      <div className="flex items-start gap-3 min-w-0">
                                        <span
                                          className="w-1.5 self-stretch rounded-full shrink-0"
                                          style={{ backgroundColor: meta.hex }}
                                          aria-hidden="true"
                                        />
                                        <div className="min-w-0 space-y-1">
                                          <div className="flex items-center gap-1.5 flex-wrap text-xs">
                                            <span className="font-bold" style={{ color: meta.hex }}>
                                              {entry.subject}
                                            </span>
                                            <span className="text-slate-300 dark:text-slate-600">
                                              ·
                                            </span>
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-[11px]">
                                              {entry.studyType}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-[11px]">
                                              {entry.confidence}
                                            </span>
                                          </div>

                                          <div
                                            className={`text-sm font-bold text-slate-900 dark:text-white ${getChapterTextClass(
                                              entry.subject
                                            )}`}
                                          >
                                            {entry.chapterName}
                                          </div>

                                          {entry.topic && (
                                            <div className="text-xs text-slate-600 dark:text-slate-300">
                                              Topic: {entry.topic}
                                            </div>
                                          )}

                                          {entry.notes && (
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                              {entry.notes}
                                            </p>
                                          )}

                                          <div className="flex items-center gap-3 flex-wrap text-[11px] text-slate-500 dark:text-slate-400 tabular-nums pt-0.5">
                                            {entry.startTime && entry.endTime && (
                                              <span>
                                                {entry.startTime} – {entry.endTime}
                                              </span>
                                            )}
                                            <span className="font-bold text-slate-700 dark:text-slate-200">
                                              {formatMinutes(entry.durationMinutes)}
                                            </span>
                                            {entry.practiceSolved > 0 && (
                                              <span>
                                                Practice: {entry.practiceCorrect}/
                                                {entry.practiceSolved} ({acc}%)
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => onDeleteEntry(entry.id)}
                                        aria-label={`Delete study session for ${entry.chapterName}`}
                                        className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0 transition-colors"
                                      >
                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================== STOP & LOG FINISHED STUDY SESSION MODAL ==================== */}
      {showFinishModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-session-modal-title"
        >
          <div className="w-full max-w-xl my-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
              <div>
                <h2
                  id="finish-session-modal-title"
                  className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white"
                >
                  Log Finished Study Session
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Break times were automatically detected and deducted. You can adjust the time
                  below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFinishModal(false)}
                aria-label="Close modal without losing captured timer time"
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form
              onSubmit={handleSaveFinishedTimerSession}
              className="p-5 overflow-y-auto space-y-4 flex-1"
            >
              {modalError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                  {modalError}
                </div>
              )}

              {/* Automatic Time Detection Box */}
              <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/70 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-teal-800 dark:text-teal-300">
                    Automatic Time Detection
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustModalDuration(-15)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-xs font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50"
                    >
                      -15m
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustModalDuration(15)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-xs font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50"
                    >
                      +15m
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                    Total Pure Studied Time (Editable)
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
                      <input
                        type="number"
                        min={0}
                        max={23}
                        aria-label="Pure studied hours"
                        value={modalHours}
                        onChange={(e) => setModalHours(e.target.value)}
                        className="w-full bg-transparent text-sm font-extrabold text-slate-900 dark:text-white focus:outline-none tabular-nums"
                      />
                      <span className="text-xs font-bold text-slate-400">hrs</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 h-10">
                      <input
                        type="number"
                        min={0}
                        max={59}
                        aria-label="Pure studied minutes"
                        value={modalMins}
                        onChange={(e) => setModalMins(e.target.value)}
                        className="w-full bg-transparent text-sm font-extrabold text-slate-900 dark:text-white focus:outline-none tabular-nums"
                      />
                      <span className="text-xs font-bold text-slate-400">mins</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-teal-200/70 dark:border-teal-800/50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      START &amp; END CLOCK TIMES
                    </span>
                    <button
                      type="button"
                      onClick={handleModalAutoCalcFromTimes}
                      className="text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:underline"
                    >
                      Auto-Calculate from Times
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="time"
                      aria-label="Start clock time"
                      value={modalStartTime}
                      onChange={(e) => setModalStartTime(e.target.value)}
                      className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white tabular-nums"
                    />
                    <input
                      type="time"
                      aria-label="End clock time"
                      value={modalEndTime}
                      onChange={(e) => setModalEndTime(e.target.value)}
                      className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Subject & Study Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="modal-subject"
                    className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    SUBJECT
                  </label>
                  <select
                    id="modal-subject"
                    value={modalSubject}
                    onChange={(e) => {
                      setModalSubject(e.target.value as Class10Subject);
                      setModalChapterId('');
                    }}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="modal-study-type"
                    className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                  >
                    STUDY TYPE
                  </label>
                  <select
                    id="modal-study-type"
                    value={modalStudyType}
                    onChange={(e) => setModalStudyType(e.target.value as StudyType)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                  >
                    {STUDY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* CHAPTER (SYLLABUS MATCH) * required */}
              <div>
                <label
                  htmlFor="modal-chapter"
                  className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  CHAPTER (SYLLABUS MATCH) <span className="text-rose-500">*</span>
                </label>
                <select
                  id="modal-chapter"
                  required
                  value={modalChapterId}
                  onChange={(e) => setModalChapterId(e.target.value)}
                  className={`w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white ${getChapterTextClass(
                    modalSubject
                  )}`}
                >
                  <option value="">Select chapter studied...</option>
                  {modalSubjectChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.order}. {c.name} ({c.unit})
                    </option>
                  ))}
                </select>
              </div>

              {/* SUB-TOPIC / CONCEPTS STUDIED */}
              <div>
                <label
                  htmlFor="modal-topic"
                  className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  SUB-TOPIC / CONCEPTS STUDIED
                </label>
                <input
                  id="modal-topic"
                  type="text"
                  value={modalTopic}
                  onChange={(e) => setModalTopic(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>

              {/* Practice Questions During Session */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                  <span>Practice Questions During Session</span>
                  <span className="text-teal-600 dark:text-teal-400 tabular-nums">
                    {modalAcc}% Accuracy
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">SOLVED</label>
                    <input
                      type="number"
                      min={0}
                      value={modalSolved}
                      onChange={(e) => {
                        setModalSolved(e.target.value);
                        const s = Math.max(0, Number(e.target.value) || 0);
                        const c = Math.min(s, Math.max(0, Number(modalCorrect) || 0));
                        setModalWrong(String(Math.max(0, s - c)));
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-emerald-600 mb-1">
                      CORRECT
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={modalCorrect}
                      onChange={(e) => {
                        setModalCorrect(e.target.value);
                        const c = Math.max(0, Number(e.target.value) || 0);
                        const s = Math.max(c, Number(modalSolved) || 0);
                        setModalSolved(String(s));
                        setModalWrong(String(Math.max(0, s - c)));
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-rose-600 mb-1">WRONG</label>
                    <input
                      type="number"
                      min={0}
                      value={modalWrong}
                      onChange={(e) => {
                        setModalWrong(e.target.value);
                        const w = Math.max(0, Number(e.target.value) || 0);
                        const c = Math.max(0, Number(modalCorrect) || 0);
                        setModalSolved(String(c + w));
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-rose-700 dark:text-rose-300 tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Confidence Level */}
              <div>
                <span className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  CONFIDENCE LEVEL
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['High', 'Medium', 'Low'] as ConfidenceLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setModalConfidence(lvl)}
                      className={`h-10 rounded-xl border text-xs font-bold transition-colors ${
                        modalConfidence === lvl
                          ? lvl === 'High'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : lvl === 'Medium'
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label
                  htmlFor="modal-notes"
                  className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
                >
                  NOTES &amp; IMPORTANT MISTAKES
                </label>
                <textarea
                  id="modal-notes"
                  rows={2}
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder="Optional quick notes from your live session..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
                />
              </div>

              {/* Spaced Revision Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 px-3.5 py-2.5">
                <span className="text-xs font-bold text-indigo-950 dark:text-indigo-100">
                  Schedule Spaced Revisions (1, 3, 5, 7, 14, 21, 30 days)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={modalScheduleRevs}
                  onClick={() => setModalScheduleRevs((v) => !v)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    modalScheduleRevs ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      modalScheduleRevs ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                Save Finished Session &amp; Reset Timer
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
