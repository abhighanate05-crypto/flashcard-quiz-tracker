import { useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  Target,
  XCircle,
} from 'lucide-react';
import {
  computeDashboardMetrics,
  computeProgressAnalytics,
  formatDuration,
} from '../lib/studyMath';
import type { Flashcard, ReviewLog, UserSettings } from '../types';

interface ProgressViewProps {
  flashcards: Flashcard[];
  reviewLogs: ReviewLog[];
  settings: UserSettings;
}

export function ProgressView({ flashcards, reviewLogs, settings }: ProgressViewProps) {
  const analytics = computeProgressAnalytics(flashcards, reviewLogs);
  const dash = computeDashboardMetrics(flashcards, reviewLogs, settings);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const maxDaily = Math.max(1, ...analytics.dailyActivity.map((d) => d.reviews));
  const maxWeekly = Math.max(1, ...analytics.weeklyActivity.map((w) => w.reviews));

  const selectedDayInfo = hoveredDay
    ? analytics.dailyActivity.find((d) => d.dateKey === hoveredDay) ?? null
    : analytics.dailyActivity[analytics.dailyActivity.length - 1] ?? null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Study Progress
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Calculated automatically from your saved flashcards and review history.
        </p>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Cards Reviewed
            </span>
            <Activity className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {analytics.totalReviews}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Today: {dash.todayReviews} reviews
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Accuracy
            </span>
            <Target className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {analytics.totalReviews > 0 ? `${analytics.accuracyPct}%` : '—'}
          </p>
          <div className="mt-1 flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {analytics.correctCount} correct
            </span>
            <span className="inline-flex items-center gap-1 text-rose-600 font-medium">
              <XCircle className="h-3.5 w-3.5" />
              {analytics.incorrectCount} incorrect
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Study Time
            </span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {formatDuration(analytics.totalStudySeconds)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Today: {formatDuration(analytics.todayStudySeconds)} · 7d:{' '}
            {formatDuration(analytics.weekStudySeconds)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Learning Streak
            </span>
            <Flame className="h-4 w-4 text-orange-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {dash.currentStreak}d
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Longest streak: {dash.longestStreak} days
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Mastered Cards
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-emerald-600">
            {dash.masteredCards}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {dash.overallProgressPct}% of {dash.totalCards} cards
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pending Cards
            </span>
            <BarChart3 className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-amber-600">
            {dash.pendingCards}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {dash.dueCards.length} due for revision now
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Daily Activity Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Daily Activity (Last 14 Days)</h2>
              <p className="text-xs text-slate-500">
                {selectedDayInfo
                  ? `${selectedDayInfo.label}: ${selectedDayInfo.reviews} reviews (${selectedDayInfo.correct} recalled, ${selectedDayInfo.incorrect} missed)`
                  : 'Hover or tap a bar for day details'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-indigo-600" />
                Correct
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-400" />
                Again
              </span>
            </div>
          </div>

          <div className="mt-6 flex h-44 items-end gap-1.5 sm:gap-2">
            {analytics.dailyActivity.map((day) => {
              const totalH = Math.round((day.reviews / maxDaily) * 100);
              const correctRatio = day.reviews > 0 ? (day.correct / day.reviews) * 100 : 0;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onMouseEnter={() => setHoveredDay(day.dateKey)}
                  onClick={() => setHoveredDay(day.dateKey)}
                  className="group flex flex-1 flex-col items-center justify-end h-full focus:outline-none"
                  title={`${day.label}: ${day.reviews} reviews`}
                >
                  <div className="flex w-full max-w-[26px] flex-col justify-end h-36 rounded-t-md bg-slate-100 overflow-hidden">
                    {day.reviews > 0 && (
                      <div
                        className="w-full flex flex-col justify-end transition-all"
                        style={{ height: `${Math.max(8, totalH)}%` }}
                      >
                        <div
                          className="w-full bg-rose-400"
                          style={{ height: `${100 - correctRatio}%` }}
                        />
                        <div
                          className="w-full bg-indigo-600 group-hover:bg-indigo-700"
                          style={{ height: `${correctRatio}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <span className="mt-2 text-[10px] font-medium text-slate-400">
                    {day.label.split(' ')[1]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Weekly Activity Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div>
            <h2 className="text-base font-bold text-slate-900">Weekly Activity (Last 8 Weeks)</h2>
            <p className="text-xs text-slate-500">
              Reviews completed and weekly accuracy percentage.
            </p>
          </div>

          <div className="mt-6 flex h-44 items-end gap-2 sm:gap-3">
            {analytics.weeklyActivity.map((week) => {
              const heightPct = Math.round((week.reviews / maxWeekly) * 100);
              return (
                <div
                  key={week.weekKey}
                  className="flex flex-1 flex-col items-center justify-end h-full"
                >
                  <span className="mb-1 text-[10px] font-semibold text-slate-500">
                    {week.reviews > 0 ? week.reviews : ''}
                  </span>
                  <div className="flex w-full max-w-[36px] items-end h-32 rounded-t-lg bg-slate-100 overflow-hidden">
                    {week.reviews > 0 && (
                      <div
                        className="w-full rounded-t-lg bg-emerald-500 transition-all"
                        style={{ height: `${Math.max(8, heightPct)}%` }}
                        title={`Week of ${week.label}: ${week.reviews} reviews (${week.accuracyPct}% accuracy)`}
                      />
                    )}
                  </div>
                  <span className="mt-2 text-[10px] font-medium text-slate-400 truncate max-w-full">
                    {week.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Rating Breakdown & Subject Mastery */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Review Rating Distribution</h2>
          <p className="text-xs text-slate-500">
            How you rated cards across all {analytics.totalReviews} recorded reviews.
          </p>

          <div className="mt-4 space-y-3">
            {(
              [
                { key: 'again', label: 'Again (Incorrect)', color: 'bg-rose-500' },
                { key: 'hard', label: 'Hard (Difficult)', color: 'bg-amber-500' },
                { key: 'good', label: 'Good', color: 'bg-sky-500' },
                { key: 'easy', label: 'Easy', color: 'bg-emerald-500' },
              ] as const
            ).map((item) => {
              const count = analytics.ratingCounts[item.key];
              const pct =
                analytics.totalReviews > 0
                  ? Math.round((count / analytics.totalReviews) * 100)
                  : 0;
              return (
                <div key={item.key}>
                  <div className="mb-1 flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-700">{item.label}</span>
                    <span className="text-slate-500">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Progress by Subject</h2>
          <p className="text-xs text-slate-500">
            Mastered cards and recall accuracy per subject.
          </p>

          {analytics.subjectBreakdown.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
              Add flashcards to see subject-level progress.
            </div>
          ) : (
            <div className="mt-4 space-y-3.5">
              {analytics.subjectBreakdown.map((subj) => (
                <div key={subj.subject}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{subj.subject}</span>
                    <span className="text-slate-500">
                      {subj.mastered}/{subj.total} mastered
                      {subj.accuracyPct !== null ? ` · ${subj.accuracyPct}% acc` : ''}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${subj.masteryPct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
