import { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, History as HistoryIcon, Play } from 'lucide-react';
import { computeProgressAnalytics, formatDuration, toLocalDateKey } from '../lib/studyMath';
import type { Flashcard, ReviewLog, ReviewRating } from '../types';

interface HistoryViewProps {
  flashcards: Flashcard[];
  reviewLogs: ReviewLog[];
  onReviseWeakSubject: (subject?: string) => void;
}

type DatePreset = 'all' | 'today' | '7d' | '30d' | 'custom';

export function HistoryView({
  flashcards,
  reviewLogs,
  onReviseWeakSubject,
}: HistoryViewProps) {
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState<'all' | ReviewRating>('all');

  const analytics = useMemo(
    () => computeProgressAnalytics(flashcards, reviewLogs),
    [flashcards, reviewLogs]
  );

  const subjects = useMemo(
    () => Array.from(new Set(reviewLogs.map((l) => l.subject_snapshot))).sort(),
    [reviewLogs]
  );

  const filteredLogs = useMemo(() => {
    const now = new Date();
    const todayKey = toLocalDateKey(now);

    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const sevenKey = toLocalDateKey(sevenDaysAgo);

    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
    const thirtyKey = toLocalDateKey(thirtyDaysAgo);

    return reviewLogs.filter((log) => {
      if (subjectFilter !== 'all' && log.subject_snapshot !== subjectFilter) return false;
      if (ratingFilter !== 'all' && log.rating !== ratingFilter) return false;

      const logDay = toLocalDateKey(log.reviewed_at);
      if (datePreset === 'today' && logDay !== todayKey) return false;
      if (datePreset === '7d' && logDay < sevenKey) return false;
      if (datePreset === '30d' && logDay < thirtyKey) return false;
      if (datePreset === 'custom') {
        if (startDate && logDay < startDate) return false;
        if (endDate && logDay > endDate) return false;
      }
      return true;
    });
  }, [reviewLogs, subjectFilter, ratingFilter, datePreset, startDate, endDate]);

  // Unique recently reviewed cards (most recent review per card)
  const recentlyReviewedCards = useMemo(() => {
    const seen = new Set<string>();
    const list: ReviewLog[] = [];
    for (const log of reviewLogs) {
      const key = log.flashcard_id ?? log.question_snapshot;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push(log);
      if (list.length >= 6) break;
    }
    return list;
  }, [reviewLogs]);

  const ratingBadge = (r: ReviewRating) => {
    if (r === 'again') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (r === 'hard') return 'bg-amber-50 text-amber-800 border-amber-200';
    if (r === 'good') return 'bg-sky-50 text-sky-800 border-sky-200';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Review History
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Permanent log of every completed review, recent cards, and frequently missed questions.
        </p>
      </div>

      {/* Recently Reviewed & Frequently Incorrect/Difficult */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Recently Reviewed Cards</h2>
          <p className="text-xs text-slate-500">Your latest active recall attempts.</p>

          {recentlyReviewedCards.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
              No reviews recorded yet. Complete a study card to build your history.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {recentlyReviewedCards.map((log) => (
                <li key={log.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {log.question_snapshot}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {log.subject_snapshot} ·{' '}
                      {new Date(log.reviewed_at).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg border px-2 py-0.5 text-xs font-semibold capitalize ${ratingBadge(
                      log.rating
                    )}`}
                  >
                    {log.rating}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Frequently Incorrect or Difficult
              </h2>
              <p className="text-xs text-slate-500">
                Cards rated &ldquo;Again&rdquo; or &ldquo;Hard&rdquo; most often.
              </p>
            </div>
            {analytics.troubleCards.length > 0 && (
              <button
                type="button"
                onClick={() => onReviseWeakSubject()}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Play className="h-3.5 w-3.5" />
                Revise Weak
              </button>
            )}
          </div>

          {analytics.troubleCards.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
              No frequently missed or hard cards recorded yet.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {analytics.troubleCards.slice(0, 5).map((card) => (
                <li key={card.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {card.question}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                        {card.subject}
                      </span>
                      <span className="text-rose-600 font-medium">
                        {card.incorrect_count} again
                      </span>
                      <span className="text-amber-600 font-medium">
                        {card.hard_count} hard
                      </span>
                    </div>
                  </div>
                  <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-amber-500" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Filters & Complete Log Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="mr-1 h-4 w-4 text-slate-400" />
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'today', label: 'Today' },
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: 'custom', label: 'Custom' },
              ] as { id: DatePreset; label: string }[]
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setDatePreset(preset.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  datePreset === preset.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {datePreset === 'custom' && (
              <>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
                  aria-label="Start date"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
                  aria-label="End date"
                />
              </>
            )}

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              aria-label="Filter history by subject"
            >
              <option value="all">All Subjects</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value as 'all' | ReviewRating)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              aria-label="Filter history by rating"
            >
              <option value="all">All Ratings</option>
              <option value="again">Again</option>
              <option value="hard">Hard</option>
              <option value="good">Good</option>
              <option value="easy">Easy</option>
            </select>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
            <HistoryIcon className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              {reviewLogs.length === 0
                ? 'No review history yet.'
                : 'No review records match the selected filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">Date &amp; Time</th>
                  <th className="py-3 pr-4">Question</th>
                  <th className="py-3 pr-4">Subject</th>
                  <th className="py-3 pr-4">Selected Rating</th>
                  <th className="py-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLogs.map((log) => {
                  const dt = new Date(log.reviewed_at);
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap py-3 pr-4 text-xs text-slate-500">
                        <div className="font-medium text-slate-700">
                          {dt.toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </div>
                        <div>
                          {dt.toLocaleTimeString(undefined, {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="max-w-md py-3 pr-4 font-medium text-slate-900">
                        <span className="line-clamp-2">{log.question_snapshot}</span>
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {log.subject_snapshot}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        <span
                          className={`inline-block rounded-lg border px-2.5 py-0.5 text-xs font-semibold capitalize ${ratingBadge(
                            log.rating
                          )}`}
                        >
                          {log.rating}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 text-right text-xs text-slate-500">
                        {formatDuration(log.study_duration_seconds)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
