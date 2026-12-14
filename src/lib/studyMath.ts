import type {
  DailyActivityPoint,
  Flashcard,
  ReviewLog,
  ReviewRating,
  UserSettings,
  WeakTopic,
  WeeklyActivityPoint,
} from '../types';

export function toLocalDateKey(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isCardDue(card: Flashcard, now = new Date()): boolean {
  return new Date(card.next_review_at).getTime() <= now.getTime();
}

export function isWeakCard(card: Flashcard): boolean {
  if (card.last_rating === 'again' || card.last_rating === 'hard') return true;
  if (card.incorrect_count > 0 || card.hard_count > 0) {
    const accuracy = card.times_reviewed > 0 ? card.correct_count / card.times_reviewed : 1;
    return accuracy < 0.8 || card.incorrect_count > 0;
  }
  return false;
}

export function getCardPriorityScore(card: Flashcard, now = new Date()): number {
  const dueMs = now.getTime() - new Date(card.next_review_at).getTime();
  const isDue = dueMs >= 0;
  const ratingPenalty =
    card.last_rating === 'again' ? 400 : card.last_rating === 'hard' ? 250 : 0;
  const missWeight = card.incorrect_count * 60 + card.hard_count * 30;
  const easePenalty = Math.round((3.0 - Number(card.ease_factor || 2.5)) * 100);
  const overdueBonus = isDue ? 1000 + Math.min(500, Math.floor(dueMs / 3_600_000)) : 0;
  const unstudiedBonus = card.times_reviewed === 0 ? 150 : 0;
  return overdueBonus + ratingPenalty + missWeight + easePenalty + unstudiedBonus;
}

export function prioritizeRevisionCards(cards: Flashcard[], now = new Date()): Flashcard[] {
  return [...cards].sort((a, b) => {
    const diff = getCardPriorityScore(b, now) - getCardPriorityScore(a, now);
    if (diff !== 0) return diff;
    return new Date(a.next_review_at).getTime() - new Date(b.next_review_at).getTime();
  });
}

export function previewNextInterval(card: Flashcard, rating: ReviewRating): string {
  const ease = Number(card.ease_factor || 2.5);
  const reps = card.repetitions;
  const interval = card.interval_days;

  if (rating === 'again') return '10m';
  if (rating === 'hard') {
    const days = Math.max(1, Math.round(Math.max(1, interval) * 1.2));
    return `${days}d`;
  }
  if (rating === 'good') {
    const nextReps = reps + 1;
    if (nextReps === 1) return '1d';
    if (nextReps === 2) return '3d';
    const days = Math.max(4, Math.round(interval * ease));
    return `${days}d`;
  }
  const nextReps = reps + 1;
  if (nextReps === 1) return '4d';
  const days = Math.max(5, Math.round(Math.max(2, interval) * ease * 1.3));
  return `${days}d`;
}

export function computeStreaks(
  logs: ReviewLog[],
  now = new Date()
): { currentStreak: number; longestStreak: number } {
  if (logs.length === 0) return { currentStreak: 0, longestStreak: 0 };

  const activeDays = new Set<string>();
  for (const log of logs) {
    activeDays.add(toLocalDateKey(log.reviewed_at));
  }

  const todayKey = toLocalDateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  let currentStreak = 0;
  if (activeDays.has(todayKey) || activeDays.has(yesterdayKey)) {
    const cursor = new Date(now);
    if (!activeDays.has(todayKey)) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activeDays.has(toLocalDateKey(cursor))) {
      currentStreak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  const sortedDays = Array.from(activeDays).sort();
  let longestStreak = 0;
  let running = 0;
  let prevDate: Date | null = null;

  for (const dayKey of sortedDays) {
    const [y, m, d] = dayKey.split('-').map(Number);
    const current = new Date(y, m - 1, d);
    if (prevDate) {
      const diffDays = Math.round((current.getTime() - prevDate.getTime()) / 86_400_000);
      running = diffDays === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDate = current;
  }

  return { currentStreak, longestStreak };
}

export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) {
    return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
  }
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

export function formatRelativeDue(dateIso: string, now = new Date()): string {
  const diffMs = new Date(dateIso).getTime() - now.getTime();
  if (diffMs <= 0) {
    const overdueMins = Math.floor(Math.abs(diffMs) / 60_000);
    if (overdueMins < 60) return overdueMins <= 1 ? 'Due now' : `Overdue ${overdueMins}m`;
    const overdueHours = Math.floor(overdueMins / 60);
    if (overdueHours < 24) return `Overdue ${overdueHours}h`;
    const overdueDays = Math.floor(overdueHours / 24);
    return `Overdue ${overdueDays}d`;
  }
  const mins = Math.ceil(diffMs / 60_000);
  if (mins < 60) return `In ${mins}m`;
  const hours = Math.ceil(mins / 60);
  if (hours < 24) return `In ${hours}h`;
  const days = Math.ceil(hours / 24);
  return `In ${days}d`;
}

export function computeDashboardMetrics(
  cards: Flashcard[],
  logs: ReviewLog[],
  settings: UserSettings,
  now = new Date()
) {
  const totalCards = cards.length;
  const studiedCards = cards.filter((c) => c.times_reviewed > 0).length;
  const masteredCards = cards.filter((c) => c.mastery_status === 'mastered').length;
  const pendingCards = totalCards - masteredCards;
  const dueCards = cards.filter((c) => isCardDue(c, now));
  const weakCards = cards.filter((c) => isWeakCard(c));

  const todayKey = toLocalDateKey(now);
  const todayLogs = logs.filter((l) => toLocalDateKey(l.reviewed_at) === todayKey);
  const todayReviews = todayLogs.length;
  const dailyGoal = Math.max(1, settings.daily_goal_cards || 20);
  const dailyGoalPct = Math.min(100, Math.round((todayReviews / dailyGoal) * 100));

  const overallProgressPct = totalCards > 0 ? Math.round((masteredCards / totalCards) * 100) : 0;
  const { currentStreak, longestStreak } = computeStreaks(logs, now);

  const bySubject = new Map<
    string,
    { total: number; due: number; reviews: number; correct: number; trouble: number }
  >();

  for (const card of cards) {
    const entry = bySubject.get(card.subject) ?? {
      total: 0,
      due: 0,
      reviews: 0,
      correct: 0,
      trouble: 0,
    };
    entry.total += 1;
    if (isCardDue(card, now)) entry.due += 1;
    entry.reviews += card.times_reviewed;
    entry.correct += card.correct_count;
    entry.trouble += card.incorrect_count * 2 + card.hard_count;
    bySubject.set(card.subject, entry);
  }

  const weakTopics: WeakTopic[] = [];
  for (const [subject, stat] of bySubject.entries()) {
    const accuracyPct =
      stat.reviews > 0 ? Math.round((stat.correct / stat.reviews) * 100) : null;
    const lowAccuracyPenalty = accuracyPct !== null && accuracyPct < 80 ? 80 - accuracyPct : 0;
    const weaknessScore = stat.trouble * 10 + lowAccuracyPenalty + stat.due * 2;
    if (stat.trouble > 0 || (accuracyPct !== null && accuracyPct < 80) || stat.due > 0) {
      weakTopics.push({
        subject,
        totalCards: stat.total,
        dueCards: stat.due,
        troubleReviews: stat.trouble,
        accuracyPct,
        weaknessScore,
      });
    }
  }

  weakTopics.sort((a, b) => b.weaknessScore - a.weaknessScore);

  return {
    totalCards,
    studiedCards,
    masteredCards,
    pendingCards,
    dueCards,
    weakCards,
    todayReviews,
    dailyGoal,
    dailyGoalPct,
    overallProgressPct,
    currentStreak,
    longestStreak,
    weakTopics,
  };
}

export function computeProgressAnalytics(
  cards: Flashcard[],
  logs: ReviewLog[],
  now = new Date()
) {
  const totalReviews = logs.length;
  const correctCount = logs.filter((l) => l.is_correct).length;
  const incorrectCount = totalReviews - correctCount;
  const accuracyPct = totalReviews > 0 ? Math.round((correctCount / totalReviews) * 100) : 0;

  const ratingCounts: Record<ReviewRating, number> = {
    again: 0,
    hard: 0,
    good: 0,
    easy: 0,
  };
  let totalStudySeconds = 0;
  let todayStudySeconds = 0;
  let weekStudySeconds = 0;

  const todayKey = toLocalDateKey(now);
  const weekStart = new Date(now);
  weekStart.setDate(weekStart.getDate() - 6);
  weekStart.setHours(0, 0, 0, 0);

  const dailyMap = new Map<string, { reviews: number; correct: number; incorrect: number; seconds: number }>();

  for (const log of logs) {
    ratingCounts[log.rating] += 1;
    const dur = Number(log.study_duration_seconds || 0);
    totalStudySeconds += dur;

    const logDate = new Date(log.reviewed_at);
    const key = toLocalDateKey(logDate);
    if (key === todayKey) todayStudySeconds += dur;
    if (logDate.getTime() >= weekStart.getTime()) weekStudySeconds += dur;

    const existing = dailyMap.get(key) ?? { reviews: 0, correct: 0, incorrect: 0, seconds: 0 };
    existing.reviews += 1;
    if (log.is_correct) existing.correct += 1;
    else existing.incorrect += 1;
    existing.seconds += dur;
    dailyMap.set(key, existing);
  }

  // Last 14 days
  const dailyActivity: DailyActivityPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = toLocalDateKey(d);
    const entry = dailyMap.get(key) ?? { reviews: 0, correct: 0, incorrect: 0, seconds: 0 };
    dailyActivity.push({
      dateKey: key,
      label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      reviews: entry.reviews,
      correct: entry.correct,
      incorrect: entry.incorrect,
      minutes: Math.round((entry.seconds / 60) * 10) / 10,
    });
  }

  // Last 8 weeks (Monday-based or 7-day rolling buckets)
  const weeklyActivity: WeeklyActivityPoint[] = [];
  for (let w = 7; w >= 0; w--) {
    const end = new Date(now);
    end.setDate(end.getDate() - w * 7);
    end.setHours(23, 59, 59, 999);
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);

    let reviews = 0;
    let correct = 0;
    for (const log of logs) {
      const t = new Date(log.reviewed_at).getTime();
      if (t >= start.getTime() && t <= end.getTime()) {
        reviews += 1;
        if (log.is_correct) correct += 1;
      }
    }

    weeklyActivity.push({
      weekKey: toLocalDateKey(start),
      label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      reviews,
      correct,
      accuracyPct: reviews > 0 ? Math.round((correct / reviews) * 100) : 0,
    });
  }

  // Subject breakdown from cards
  const subjectMap = new Map<
    string,
    { subject: string; total: number; mastered: number; reviewed: number; correct: number; totalAttempts: number }
  >();
  for (const card of cards) {
    const item = subjectMap.get(card.subject) ?? {
      subject: card.subject,
      total: 0,
      mastered: 0,
      reviewed: 0,
      correct: 0,
      totalAttempts: 0,
    };
    item.total += 1;
    if (card.mastery_status === 'mastered') item.mastered += 1;
    if (card.times_reviewed > 0) item.reviewed += 1;
    item.correct += card.correct_count;
    item.totalAttempts += card.times_reviewed;
    subjectMap.set(card.subject, item);
  }

  const subjectBreakdown = Array.from(subjectMap.values())
    .map((s) => ({
      ...s,
      accuracyPct: s.totalAttempts > 0 ? Math.round((s.correct / s.totalAttempts) * 100) : null,
      masteryPct: s.total > 0 ? Math.round((s.mastered / s.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // Frequently incorrect or difficult cards
  const troubleCards = cards
    .filter((c) => c.incorrect_count > 0 || c.hard_count > 0)
    .sort((a, b) => {
      const scoreA = a.incorrect_count * 2 + a.hard_count;
      const scoreB = b.incorrect_count * 2 + b.hard_count;
      return scoreB - scoreA;
    });

  return {
    totalReviews,
    correctCount,
    incorrectCount,
    accuracyPct,
    ratingCounts,
    totalStudySeconds,
    todayStudySeconds,
    weekStudySeconds,
    dailyActivity,
    weeklyActivity,
    subjectBreakdown,
    troubleCards,
  };
}
