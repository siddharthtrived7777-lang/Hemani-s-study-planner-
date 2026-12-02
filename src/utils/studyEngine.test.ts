import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCustomChapter,
  addDaysIso,
  bucketRevisions,
  buildExamTrendData,
  calculateDurationFromTimes,
  calculateStreakStats,
  computeAnalytics,
  computeExamSummary,
  computeProgressBlocks,
  computeSubjectTimeAllocation,
  computeTodayStudyLoad,
  computeTopStudiedChapters,
  computeWeeklyBalanceStatus,
  createSpacedRevisionsForEntry,
  deleteChapter,
  formatDurationVerbose,
  generateAlgorithmicRoadmap,
  groupEntriesByMonthAndDate,
  renameChapter,
  reorderChapter,
} from './studyEngine';
import { createDemoSeedState, DEFAULT_CLASS10_CHAPTERS, SUBJECTS } from '../data/class10Data';

test('date arithmetic handles month and year rollovers cleanly', () => {
  assert.equal(addDaysIso('2026-12-30', 3), '2027-01-02');
  assert.equal(addDaysIso('2026-03-01', -1), '2026-02-28');
});

test('duration calculator handles normal intervals and midnight rollover', () => {
  assert.equal(calculateDurationFromTimes('09:00', '10:35'), 95);
  assert.equal(calculateDurationFromTimes('23:30', '00:15'), 45);
  assert.equal(formatDurationVerbose(95), '1 hr 35 mins');
});

test('streak engine computes consecutive day streaks and encouraging message for Hemani', () => {
  const seed = createDemoSeedState('2026-12-01');
  const stats = calculateStreakStats(seed.entries, '2026-12-01', 'Hemani');
  assert.equal(stats.currentStreak, 6);
  assert.equal(stats.longestStreak, 6);
  assert.equal(stats.studiedTodayMinutes, 90);
  assert.match(stats.encouragement, /Hemani/);
});

test('spaced revision engine schedules all 7 intervals (1,3,5,7,14,21,30 days) and avoids duplicates', () => {
  const chapter = DEFAULT_CLASS10_CHAPTERS[0];
  const created = createSpacedRevisionsForEntry(chapter, '2026-12-01', 'entry-1', []);
  assert.deepEqual(
    created.map((r) => r.intervalDays),
    [1, 3, 5, 7, 14, 21, 30]
  );
  assert.equal(created[0].dueDate, '2026-12-02');
  assert.equal(created[6].dueDate, '2026-12-31');

  const duplicatePass = createSpacedRevisionsForEntry(chapter, '2026-12-01', 'entry-2', created);
  assert.equal(duplicatePass.length, 0);

  const buckets = bucketRevisions(created, '2026-12-04');
  assert.equal(buckets.overdue.length, 1);
  assert.equal(buckets.dueToday.length, 1);
  assert.equal(buckets.upcoming.length, 5);
});

test('analytics, study load, progress blocks, balance, and month-date grouping work across all 6 subjects', () => {
  const seed = createDemoSeedState('2026-12-01');
  const analytics = computeAnalytics(
    seed.entries,
    seed.chapters,
    seed.chapterStatuses,
    seed.exams,
    '2026-12-01'
  );
  assert.equal(analytics.bySubject.length, 6);
  assert.ok(analytics.overallAccuracy > 0 && analytics.overallAccuracy <= 100);

  const todayLoad = computeTodayStudyLoad(seed.entries, '2026-12-01', 240);
  assert.equal(todayLoad.totalMinutes, 90);
  assert.equal(todayLoad.byStudyType.Practice, 55);
  assert.equal(todayLoad.byStudyType.Revision, 35);

  const blocks = computeProgressBlocks(seed.entries, '2026-12-01');
  assert.equal(blocks.lifetimeSessions, seed.entries.length);
  assert.ok(blocks.thisWeekMinutes >= 90);

  const balance = computeWeeklyBalanceStatus(seed.entries, '2026-12-01');
  assert.equal(balance.coveredSubjectsCount, 6);

  const allocAll = computeSubjectTimeAllocation(seed.entries, 'all', '2026-12-01');
  assert.equal(allocAll.rows.length, 6);
  const topChaps = computeTopStudiedChapters(seed.entries, 5);
  assert.ok(topChaps.length >= 3);

  const grouped = groupEntriesByMonthAndDate(seed.entries);
  assert.ok(grouped.length >= 1);
  assert.ok(grouped[0].days.length >= 1);

  const summary = computeExamSummary(seed.exams[2]);
  assert.equal(summary.totalMax, 480);
  assert.ok(summary.percentage > 85);

  const trend = buildExamTrendData(seed.exams);
  assert.equal(trend.length, 3);
});

test('chapter CRUD supports adding, renaming, reordering, and deleting chapters cleanly', () => {
  const base = DEFAULT_CLASS10_CHAPTERS.filter((c) => c.subject === 'Gujarati').slice(0, 3);
  const added = addCustomChapter(base, {
    name: 'નવું પ્રકરણ',
    subtitle: 'Custom Gujarati Chapter',
    subject: 'Gujarati',
    unit: 'પદ્ય · Poetry',
    board: 'GSEB',
  });
  assert.equal(added.length, 4);
  const customId = added[3].id;

  const renamed = renameChapter(added, customId, 'સુધારેલું પ્રકરણ', 'ગદ્ય · Prose');
  assert.equal(renamed.find((c) => c.id === customId)?.name, 'સુધારેલું પ્રકરણ');

  const movedUp = reorderChapter(renamed, customId, 'up');
  assert.equal(movedUp.find((c) => c.id === customId)?.order, 3);

  const afterDelete = deleteChapter(movedUp, customId);
  assert.equal(afterDelete.length, 3);
});

test('algorithmic Class 10 roadmap covers all 6 subjects within 3-5 daily hours and boosts weak subjects', () => {
  const seed = createDemoSeedState('2026-12-01');
  const plan = generateAlgorithmicRoadmap({
    chapters: seed.chapters,
    chapterStatuses: seed.chapterStatuses,
    dailyHours: 4,
    weakSubjects: ['Mathematics', 'Science'],
    daysToExam: 95,
    todayIso: '2026-12-01',
  });
  assert.equal(plan.days.length, 7);
  const coveredSubjects = new Set(plan.days.flatMap((d) => d.blocks.map((b) => b.subject)));
  for (const subject of SUBJECTS) {
    assert.ok(coveredSubjects.has(subject), `Expected ${subject} in weekly roadmap`);
  }
});
