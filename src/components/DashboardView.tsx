import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Target,
} from 'lucide-react';
import {
  computeDashboardMetrics,
  formatRelativeDue,
  prioritizeRevisionCards,
} from '../lib/studyMath';
import type { Flashcard, NavTab, ReviewLog, StudyMode, UserSettings } from '../types';

interface DashboardViewProps {
  flashcards: Flashcard[];
  reviewLogs: ReviewLog[];
  settings: UserSettings;
  onNavigate: (tab: NavTab) => void;
  onStartStudy: (mode: StudyMode, subject?: string) => void;
  onRestartRevision: (scope: 'all' | 'weak_only') => Promise<number>;
  onAddStarterDeck: () => Promise<void>;
  addingStarterDeck: boolean;
}

export function DashboardView({
  flashcards,
  reviewLogs,
  settings,
  onNavigate,
  onStartStudy,
  onRestartRevision,
  onAddStarterDeck,
  addingStarterDeck,
}: DashboardViewProps) {
  const metrics = computeDashboardMetrics(flashcards, reviewLogs, settings);
  const prioritizedDue = prioritizeRevisionCards(metrics.dueCards).slice(0, 4);

  const statCards = [
    {
      label: 'Total Flashcards',
      value: metrics.totalCards,
      sub: `${metrics.dueCards.length} due now`,
      icon: Layers,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Cards Studied',
      value: metrics.studiedCards,
      sub:
        metrics.totalCards > 0
          ? `${Math.round((metrics.studiedCards / metrics.totalCards) * 100)}% touched`
          : 'No cards yet',
      icon: BookOpen,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Mastered Cards',
      value: metrics.masteredCards,
      sub: `${metrics.overallProgressPct}% mastery`,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pending Cards',
      value: metrics.pendingCards,
      sub: 'New or learning',
      icon: Clock,
      tone: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live overview of your flashcards, daily goal, streak, and revision priorities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('flashcards')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            Add Cards
          </button>
          <button
            type="button"
            onClick={() => onStartStudy(metrics.dueCards.length > 0 ? 'due' : 'all')}
            disabled={metrics.totalCards === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {metrics.dueCards.length > 0
              ? `Study Due (${metrics.dueCards.length})`
              : 'Start Studying'}
          </button>
        </div>
      </div>

      {metrics.totalCards === 0 && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-6">
          <h2 className="text-base font-bold text-slate-900">
            Your deck is empty — let&apos;s get started
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Add your own flashcards in Flashcards, import a CSV/JSON file, or load a 6-card starter deck to try studying right away.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('flashcards')}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Create Flashcards
            </button>
            <button
              type="button"
              disabled={addingStarterDeck}
              onClick={() => void onAddStarterDeck()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {addingStarterDeck ? 'Loading...' : 'Load 6 Sample Cards'}
            </button>
          </div>
        </div>
      )}

      {/* Stat Grid */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {item.label}
                </span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {item.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{item.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Daily Progress, Streak, Overall Learning Progress */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Target className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Daily Study Progress</h2>
                <p className="text-xs text-slate-500">Goal: {metrics.dailyGoal} reviews today</p>
              </div>
            </div>
            <span className="text-sm font-bold text-indigo-600">
              {metrics.todayReviews} / {metrics.dailyGoal}
            </span>
          </div>

          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${metrics.dailyGoalPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {metrics.dailyGoalPct >= 100
              ? 'Daily goal reached!'
              : `${metrics.dailyGoalPct}% of today's target completed`}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                <Flame className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Current Study Streak</h2>
                <p className="text-xs text-slate-500">Longest: {metrics.longestStreak} days</p>
              </div>
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900">
            {metrics.currentStreak}{' '}
            <span className="text-base font-semibold text-slate-500">
              {metrics.currentStreak === 1 ? 'day' : 'days'}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.currentStreak > 0
              ? 'Complete at least 1 review daily to keep your streak.'
              : 'Review a card today to start your study streak.'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Overall Learning Progress</h2>
              <p className="text-xs text-slate-500">
                {metrics.masteredCards} of {metrics.totalCards} cards mastered
              </p>
            </div>
            <span className="text-lg font-extrabold text-emerald-600">
              {metrics.overallProgressPct}%
            </span>
          </div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${metrics.overallProgressPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>Studied: {metrics.studiedCards}</span>
            <span>Pending: {metrics.pendingCards}</span>
          </div>
        </div>
      </div>

      {/* Due for Revision & Weak Topics */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Due for Revision</h2>
              <p className="text-xs text-slate-500">
                Prioritizes incorrect, hard, and overdue cards automatically.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {metrics.totalCards > 0 && (
                <button
                  type="button"
                  onClick={() => void onRestartRevision('all')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="Make all cards due now without erasing review history"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restart Revision
                </button>
              )}
              {metrics.dueCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => onStartStudy('due')}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Revise ({metrics.dueCards.length})
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {prioritizedDue.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
              <p className="text-sm font-medium text-slate-700">
                {metrics.totalCards === 0
                  ? 'No flashcards added yet.'
                  : 'All caught up! No cards are currently due.'}
              </p>
              {metrics.totalCards > 0 && (
                <button
                  type="button"
                  onClick={() => void onRestartRevision('all')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restart Revision Anyway
                </button>
              )}
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {prioritizedDue.map((card) => (
                <li key={card.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {card.question}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {card.subject}
                      </span>
                      <span>{formatRelativeDue(card.next_review_at)}</span>
                      {card.incorrect_count > 0 && (
                        <span className="font-medium text-rose-600">
                          {card.incorrect_count} missed
                        </span>
                      )}
                      {card.hard_count > 0 && (
                        <span className="font-medium text-amber-600">
                          {card.hard_count} hard
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartStudy('due', card.subject)}
                    className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                  >
                    Study
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Weak Topics Needing Revision</h2>
              <p className="text-xs text-slate-500">
                Ranked from your real review accuracy, hard ratings, and due backlog.
              </p>
            </div>
            <AlertCircle className="h-5 w-5 text-amber-500" />
          </div>

          {metrics.weakTopics.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
              <p className="text-sm font-medium text-slate-700">
                {metrics.totalCards === 0
                  ? 'Add flashcards and complete reviews to see weak topics.'
                  : 'No weak topics flagged right now — great consistency!'}
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {metrics.weakTopics.slice(0, 5).map((topic) => (
                <li
                  key={topic.subject}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {topic.subject}
                      </span>
                      {topic.accuracyPct !== null && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            topic.accuracyPct < 70
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {topic.accuracyPct}% accuracy
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {topic.totalCards} cards · {topic.dueCards} due
                      {topic.troubleReviews > 0 ? ` · ${topic.troubleReviews} trouble signals` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartStudy('weak', topic.subject)}
                    className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-indigo-600 border border-slate-200 hover:bg-indigo-50"
                  >
                    Revise Topic
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
