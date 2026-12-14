import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import {
  formatDuration,
  formatRelativeDue,
  isCardDue,
  isWeakCard,
  previewNextInterval,
  prioritizeRevisionCards,
} from '../lib/studyMath';
import type { Flashcard, ReviewLog, ReviewRating, StudyMode, UserSettings } from '../types';

interface StudyViewProps {
  flashcards: Flashcard[];
  settings: UserSettings;
  initialMode: StudyMode;
  initialSubject: string;
  onSubmitReview: (
    flashcardId: string,
    rating: ReviewRating,
    durationSeconds: number
  ) => Promise<{ flashcard: Flashcard; review_log: ReviewLog } | null>;
  onRestartRevision: (scope: 'all' | 'weak_only') => Promise<number>;
  onGoToFlashcards: () => void;
}

function shuffleIds(ids: string[]): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function StudyView({
  flashcards,
  settings,
  initialMode,
  initialSubject,
  onSubmitReview,
  onRestartRevision,
  onGoToFlashcards,
}: StudyViewProps) {
  const [mode, setMode] = useState<StudyMode>(initialMode);
  const [subject, setSubject] = useState<string>(initialSubject);
  const [category, setCategory] = useState<string>('all');
  const [shuffled, setShuffled] = useState<boolean>(settings.default_shuffle);

  const [deckIds, setDeckIds] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sessionCompleted, setSessionCompleted] = useState(false);

  const [sessionStats, setSessionStats] = useState<{
    reviewed: number;
    correct: number;
    seconds: number;
  }>({ reviewed: 0, correct: 0, seconds: 0 });

  const cardShownAtRef = useRef<number>(Date.now());

  useEffect(() => {
    setMode(initialMode);
    setSubject(initialSubject);
    setCategory('all');
  }, [initialMode, initialSubject]);

  const subjects = useMemo(
    () => Array.from(new Set(flashcards.map((c) => c.subject))).sort(),
    [flashcards]
  );

  const categories = useMemo(() => {
    const base =
      subject === 'all' ? flashcards : flashcards.filter((c) => c.subject === subject);
    return Array.from(new Set(base.map((c) => c.category))).sort();
  }, [flashcards, subject]);

  const cardMap = useMemo(() => {
    const map = new Map<string, Flashcard>();
    flashcards.forEach((c) => map.set(c.id, c));
    return map;
  }, [flashcards]);

  const matchingCards = useMemo(() => {
    const now = new Date();
    const filtered = flashcards.filter((c) => {
      if (subject !== 'all' && c.subject !== subject) return false;
      if (category !== 'all' && c.category !== category) return false;
      if (mode === 'due') return isCardDue(c, now);
      if (mode === 'weak') return isWeakCard(c);
      return true;
    });
    return mode === 'all' ? filtered : prioritizeRevisionCards(filtered, now);
  }, [flashcards, subject, category, mode]);

  const rebuildDeck = useCallback(
    (useShuffle = shuffled) => {
      const ids = matchingCards.map((c) => c.id);
      setDeckIds(useShuffle ? shuffleIds(ids) : ids);
      setCurrentIndex(0);
      setShowAnswer(false);
      setSessionCompleted(false);
      cardShownAtRef.current = Date.now();
    },
    [matchingCards, shuffled]
  );

  // Rebuild deck whenever filters or mode change
  useEffect(() => {
    const ids = matchingCards.map((c) => c.id);
    setDeckIds(shuffled ? shuffleIds(ids) : ids);
    setCurrentIndex(0);
    setShowAnswer(false);
    setSessionCompleted(false);
    cardShownAtRef.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, subject, category]);

  // Keep deck synced if cards are added or deleted externally
  useEffect(() => {
    if (deckIds.length === 0 && matchingCards.length > 0 && !sessionCompleted) {
      rebuildDeck();
    } else {
      const validIds = deckIds.filter((id) => cardMap.has(id));
      if (validIds.length !== deckIds.length) {
        setDeckIds(validIds);
        setCurrentIndex((idx) => Math.max(0, Math.min(idx, Math.max(0, validIds.length - 1))));
      }
    }
  }, [cardMap, deckIds, matchingCards.length, rebuildDeck, sessionCompleted]);

  const currentCard = deckIds[currentIndex] ? cardMap.get(deckIds[currentIndex]) ?? null : null;

  const goPrevious = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
      setShowAnswer(false);
      cardShownAtRef.current = Date.now();
    }
  }, [currentIndex]);

  const goNext = useCallback(() => {
    if (currentIndex + 1 < deckIds.length) {
      setCurrentIndex((i) => i + 1);
      setShowAnswer(false);
      cardShownAtRef.current = Date.now();
    } else if (deckIds.length > 0) {
      setSessionCompleted(true);
    }
  }, [currentIndex, deckIds.length]);

  const toggleShuffle = () => {
    const nextShuffle = !shuffled;
    setShuffled(nextShuffle);
    rebuildDeck(nextShuffle);
  };

  const handleRate = useCallback(
    async (rating: ReviewRating) => {
      if (!currentCard || submitting) return;
      setSubmitting(true);
      const elapsedSeconds = Math.max(
        1,
        Math.min(300, Math.round((Date.now() - cardShownAtRef.current) / 1000))
      );

      try {
        const res = await onSubmitReview(currentCard.id, rating, elapsedSeconds);
        if (!res) return;

        setSessionStats((prev) => ({
          reviewed: prev.reviewed + 1,
          correct: prev.correct + (rating === 'again' ? 0 : 1),
          seconds: prev.seconds + elapsedSeconds,
        }));

        if (currentIndex + 1 < deckIds.length) {
          setCurrentIndex((i) => i + 1);
          setShowAnswer(false);
          cardShownAtRef.current = Date.now();
        } else {
          setSessionCompleted(true);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [currentCard, currentIndex, deckIds.length, onSubmitReview, submitting]
  );

  // Keyboard shortcuts for desktop study speed
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (sessionCompleted || !currentCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setShowAnswer((prev) => !prev);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrevious();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (showAnswer && e.key === '1') {
        void handleRate('again');
      } else if (showAnswer && e.key === '2') {
        void handleRate('hard');
      } else if (showAnswer && e.key === '3') {
        void handleRate('good');
      } else if (showAnswer && e.key === '4') {
        void handleRate('easy');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, goNext, goPrevious, handleRate, sessionCompleted, showAnswer]);

  const handleRestartDbRevision = async (scope: 'all' | 'weak_only') => {
    const count = await onRestartRevision(scope);
    if (count > 0) {
      setMode('due');
      setSessionStats({ reviewed: 0, correct: 0, seconds: 0 });
      setSessionCompleted(false);
    }
  };

  const progressPct =
    deckIds.length > 0 ? Math.round(((currentIndex + (sessionCompleted ? 1 : 0)) / deckIds.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Study &amp; Revision
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Active recall with automatic spaced-repetition scheduling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleShuffle}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
              shuffled
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Shuffle className="h-4 w-4" />
            {shuffled ? 'Shuffled' : 'Shuffle'}
          </button>

          <button
            type="button"
            onClick={() => {
              setSessionStats({ reviewed: 0, correct: 0, seconds: 0 });
              rebuildDeck();
            }}
            disabled={matchingCards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            Restart Session
          </button>
        </div>
      </div>

      {/* Mode & Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          {(
            [
              { id: 'due', label: 'Due for Revision' },
              { id: 'weak', label: 'Weak Cards' },
              { id: 'all', label: 'All Cards' },
            ] as { id: StudyMode; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition ${
                mode === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setCategory('all');
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            aria-label="Filter study subject"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            aria-label="Filter study category"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Flashcard Stage */}
      {flashcards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h2 className="text-base font-bold text-slate-900">No flashcards to study yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Add cards first, then return here to quiz yourself.
          </p>
          <button
            type="button"
            onClick={onGoToFlashcards}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Go to Flashcards
          </button>
        </div>
      ) : deckIds.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-2xs">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            {mode === 'due'
              ? 'No cards are currently due for revision'
              : mode === 'weak'
                ? 'No weak cards found in this filter'
                : 'No flashcards match this filter'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            You can switch to All Cards or restart your revision queue whenever you want extra practice.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleRestartDbRevision('all')}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <RotateCcw className="h-4 w-4" />
              Restart Revision (All Cards)
            </button>
            <button
              type="button"
              onClick={() => setMode('all')}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Practice All Cards
            </button>
          </div>
        </div>
      ) : sessionCompleted ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-extrabold text-slate-900">Study Session Complete</h2>
          <p className="mt-1 text-sm text-slate-600">
            All reviews have been saved to your permanent progress and history.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4">
            <div>
              <p className="text-xs font-medium text-slate-500">Reviewed</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">
                {sessionStats.reviewed}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Accuracy</p>
              <p className="mt-1 text-xl font-extrabold text-emerald-600">
                {sessionStats.reviewed > 0
                  ? `${Math.round((sessionStats.correct / sessionStats.reviewed) * 100)}%`
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Study Time</p>
              <p className="mt-1 text-xl font-extrabold text-indigo-600">
                {formatDuration(sessionStats.seconds)}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSessionStats({ reviewed: 0, correct: 0, seconds: 0 });
                rebuildDeck();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <RotateCcw className="h-4 w-4" />
              Study Deck Again
            </button>
            <button
              type="button"
              onClick={() => void handleRestartDbRevision('weak_only')}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Revise Weak Cards
            </button>
          </div>
        </div>
      ) : (
        currentCard && (
          <div className="mx-auto max-w-2xl space-y-5">
            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>
                  Card {currentIndex + 1} of {deckIds.length}
                </span>
                <span>
                  Reviewed {currentCard.times_reviewed}× · {formatRelativeDue(currentCard.next_review_at)}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${Math.max(4, progressPct)}%` }}
                />
              </div>
            </div>

            {/* Single Question Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm transition-all">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700">
                    {currentCard.subject}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
                    {currentCard.category}
                  </span>
                  <span className="rounded-lg border border-slate-200 px-2 py-0.5 font-medium capitalize text-slate-600">
                    {currentCard.difficulty}
                  </span>
                </div>

                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  Reviewed {currentCard.times_reviewed}×
                </span>
              </div>

              <div className="my-8 min-h-[120px] flex flex-col justify-center">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Question
                </p>
                <h2 className="mt-2 text-xl sm:text-2xl font-bold leading-snug text-slate-900 whitespace-pre-wrap">
                  {currentCard.question}
                </h2>
              </div>

              {/* Answer Reveal Panel */}
              {showAnswer && (
                <div className="mb-6 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5 transition-all">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                    Answer
                  </p>
                  <p className="mt-2 text-base leading-relaxed text-slate-800 whitespace-pre-wrap">
                    {currentCard.answer}
                  </p>
                </div>
              )}

              {/* Primary Card Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={goPrevious}
                  disabled={currentIndex === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>

                <button
                  type="button"
                  onClick={() => setShowAnswer((s) => !s)}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
                >
                  {showAnswer ? (
                    <>
                      <EyeOff className="h-4 w-4" />
                      Hide Answer
                    </>
                  ) : (
                    <>
                      <Eye className="h-4 w-4" />
                      Show Answer
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={goNext}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Rating Buttons (Again, Hard, Good, Easy) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {showAnswer
                    ? 'How well did you recall this card?'
                    : 'Reveal the answer first, or rate right away'}
                </p>
                {submitting && <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />}
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    {
                      id: 'again',
                      label: 'Again',
                      key: '1',
                      style:
                        'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100',
                    },
                    {
                      id: 'hard',
                      label: 'Hard',
                      key: '2',
                      style:
                        'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
                    },
                    {
                      id: 'good',
                      label: 'Good',
                      key: '3',
                      style:
                        'border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100',
                    },
                    {
                      id: 'easy',
                      label: 'Easy',
                      key: '4',
                      style:
                        'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
                    },
                  ] as { id: ReviewRating; label: string; key: string; style: string }[]
                ).map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRate(btn.id)}
                    className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 transition disabled:opacity-50 ${btn.style}`}
                  >
                    <span className="text-sm font-bold">{btn.label}</span>
                    <span className="mt-0.5 text-[11px] opacity-80">
                      {previewNextInterval(currentCard, btn.id)}
                      {settings.show_keyboard_hints ? ` · [${btn.key}]` : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {settings.show_keyboard_hints && (
              <p className="hidden sm:block text-center text-xs text-slate-400">
                Shortcuts: Space to flip · ← / → to navigate · 1–4 to rate
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
}
