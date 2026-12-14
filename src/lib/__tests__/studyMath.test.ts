import { describe, expect, it } from 'vitest';
import {
  computeDashboardMetrics,
  computeProgressAnalytics,
  computeStreaks,
  previewNextInterval,
  prioritizeRevisionCards,
} from '../studyMath';
import type { Flashcard, ReviewLog, UserSettings } from '../../types';

function makeCard(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: 'c1',
    user_id: 'u1',
    question: 'What is 2 + 2?',
    answer: '4',
    subject: 'Math',
    category: 'Arithmetic',
    difficulty: 'easy',
    times_reviewed: 0,
    correct_count: 0,
    incorrect_count: 0,
    hard_count: 0,
    ease_factor: 2.5,
    interval_days: 0,
    repetitions: 0,
    last_rating: null,
    mastery_status: 'new',
    next_review_at: '2026-12-14T10:00:00Z',
    last_reviewed_at: null,
    created_at: '2026-12-14T09:00:00Z',
    updated_at: '2026-12-14T09:00:00Z',
    ...overrides,
  };
}

function makeLog(overrides: Partial<ReviewLog> = {}): ReviewLog {
  return {
    id: 'l1',
    user_id: 'u1',
    flashcard_id: 'c1',
    question_snapshot: 'What is 2 + 2?',
    subject_snapshot: 'Math',
    category_snapshot: 'Arithmetic',
    card_difficulty_snapshot: 'easy',
    rating: 'good',
    is_correct: true,
    study_duration_seconds: 12,
    reviewed_at: '2026-12-14T12:00:00',
    ...overrides,
  };
}

const SETTINGS: UserSettings = {
  user_id: 'u1',
  daily_goal_cards: 10,
  default_shuffle: false,
  auto_advance: false,
  show_keyboard_hints: true,
  updated_at: '2026-12-14T09:00:00Z',
};

describe('studyMath', () => {
  it('computes honest zero stats when no cards or logs exist', () => {
    const now = new Date('2026-12-14T15:00:00');
    const dash = computeDashboardMetrics([], [], SETTINGS, now);
    expect(dash.totalCards).toBe(0);
    expect(dash.studiedCards).toBe(0);
    expect(dash.masteredCards).toBe(0);
    expect(dash.pendingCards).toBe(0);
    expect(dash.overallProgressPct).toBe(0);
    expect(dash.currentStreak).toBe(0);
    expect(dash.weakTopics).toEqual([]);
  });

  it('prioritizes difficult and incorrect due cards ahead of easy future cards', () => {
    const now = new Date('2026-12-14T15:00:00Z');
    const easyFuture = makeCard({
      id: 'easy-future',
      next_review_at: '2026-12-20T15:00:00Z',
      last_rating: 'easy',
      times_reviewed: 3,
      correct_count: 3,
      mastery_status: 'mastered',
    });
    const dueGood = makeCard({
      id: 'due-good',
      next_review_at: '2026-12-14T14:00:00Z',
      last_rating: 'good',
      times_reviewed: 1,
      correct_count: 1,
    });
    const dueAgain = makeCard({
      id: 'due-again',
      next_review_at: '2026-12-14T14:00:00Z',
      last_rating: 'again',
      times_reviewed: 3,
      incorrect_count: 2,
      ease_factor: 1.9,
    });

    const sorted = prioritizeRevisionCards([easyFuture, dueGood, dueAgain], now);
    expect(sorted.map((c) => c.id)).toEqual(['due-again', 'due-good', 'easy-future']);
  });

  it('computes current and longest study streaks accurately', () => {
    const now = new Date('2026-12-14T18:00:00');
    const logs = [
      makeLog({ id: '1', reviewed_at: '2026-12-14T10:00:00' }),
      makeLog({ id: '2', reviewed_at: '2026-12-13T10:00:00' }),
      makeLog({ id: '3', reviewed_at: '2026-12-12T10:00:00' }),
      // gap on Dec 11
      makeLog({ id: '4', reviewed_at: '2026-12-10T10:00:00' }),
      makeLog({ id: '5', reviewed_at: '2026-12-09T10:00:00' }),
    ];

    const streaks = computeStreaks(logs, now);
    expect(streaks.currentStreak).toBe(3);
    expect(streaks.longestStreak).toBe(3);
  });

  it('computes progress analytics accuracy and study time from logs', () => {
    const now = new Date('2026-12-14T18:00:00');
    const cards = [
      makeCard({ id: 'c1', subject: 'Math', mastery_status: 'mastered', times_reviewed: 2, correct_count: 2 }),
      makeCard({ id: 'c2', subject: 'Biology', mastery_status: 'learning', times_reviewed: 2, correct_count: 1, incorrect_count: 1, hard_count: 1 }),
    ];
    const logs = [
      makeLog({ id: 'l1', flashcard_id: 'c1', rating: 'good', is_correct: true, study_duration_seconds: 15, reviewed_at: '2026-12-14T11:00:00' }),
      makeLog({ id: 'l2', flashcard_id: 'c2', rating: 'again', is_correct: false, study_duration_seconds: 25, reviewed_at: '2026-12-14T11:02:00' }),
      makeLog({ id: 'l3', flashcard_id: 'c2', rating: 'hard', is_correct: true, study_duration_seconds: 20, reviewed_at: '2026-12-14T11:05:00' }),
    ];

    const analytics = computeProgressAnalytics(cards, logs, now);
    expect(analytics.totalReviews).toBe(3);
    expect(analytics.correctCount).toBe(2);
    expect(analytics.incorrectCount).toBe(1);
    expect(analytics.accuracyPct).toBe(67);
    expect(analytics.totalStudySeconds).toBe(60);
    expect(analytics.troubleCards.map((c) => c.id)).toEqual(['c2']);
  });

  it('previews SM-2 intervals accurately', () => {
    const fresh = makeCard();
    expect(previewNextInterval(fresh, 'again')).toBe('10m');
    expect(previewNextInterval(fresh, 'hard')).toBe('1d');
    expect(previewNextInterval(fresh, 'good')).toBe('1d');
    expect(previewNextInterval(fresh, 'easy')).toBe('4d');
  });
});
