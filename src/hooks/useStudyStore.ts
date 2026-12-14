import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type {
  Flashcard,
  FlashcardInput,
  ReviewLog,
  ReviewRating,
  ToastMessage,
  UserSettings,
} from '../types';

const DEFAULT_SETTINGS = (userId: string): UserSettings => ({
  user_id: userId,
  daily_goal_cards: 20,
  default_shuffle: false,
  auto_advance: false,
  show_keyboard_hints: true,
  updated_at: new Date().toISOString(),
});

export function useStudyStore() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [reviewLogs, setReviewLogs] = useState<ReviewLog[]>([]);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchAllData = useCallback(
    async (userId: string) => {
      setDataLoading(true);
      try {
        const [cardsRes, logsRes, settingsRes] = await Promise.all([
          supabase
            .from('flashcards')
            .select('*')
            .order('created_at', { ascending: false }),
          supabase
            .from('review_logs')
            .select('*')
            .order('reviewed_at', { ascending: false })
            .limit(2000),
          supabase
            .from('user_settings')
            .select('*')
            .eq('user_id', userId)
            .maybeSingle(),
        ]);

        if (cardsRes.error) throw cardsRes.error;
        if (logsRes.error) throw logsRes.error;
        if (settingsRes.error) throw settingsRes.error;

        setFlashcards((cardsRes.data ?? []) as Flashcard[]);
        setReviewLogs((logsRes.data ?? []) as ReviewLog[]);

        if (settingsRes.data) {
          setSettings(settingsRes.data as UserSettings);
        } else {
          const initial = DEFAULT_SETTINGS(userId);
          const { data: createdSettings, error: insertErr } = await supabase
            .from('user_settings')
            .upsert(
              {
                user_id: userId,
                daily_goal_cards: initial.daily_goal_cards,
                default_shuffle: initial.default_shuffle,
                auto_advance: initial.auto_advance,
                show_keyboard_hints: initial.show_keyboard_hints,
              },
              { onConflict: 'user_id' }
            )
            .select()
            .single();

          if (insertErr) {
            setSettings(initial);
          } else {
            setSettings(createdSettings as UserSettings);
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load study records.';
        addToast('error', msg);
      } finally {
        setDataLoading(false);
      }
    },
    [addToast]
  );

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        addToast('error', error.message);
      }
      setSession(data.session ?? null);
      setAuthLoading(false);
      if (data.session?.user) {
        void fetchAllData(data.session.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setSession(nextSession);
      setAuthLoading(false);

      if (nextSession?.user) {
        void fetchAllData(nextSession.user.id);
      } else {
        setFlashcards([]);
        setReviewLogs([]);
        setSettings(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [addToast, fetchAllData]);

  const addFlashcard = useCallback(
    async (input: FlashcardInput): Promise<Flashcard | null> => {
      if (!session?.user) return null;
      const payload = {
        user_id: session.user.id,
        question: input.question.trim(),
        answer: input.answer.trim(),
        subject: input.subject.trim(),
        category: input.category.trim() || 'General',
        difficulty: input.difficulty,
      };
      const { data, error } = await supabase
        .from('flashcards')
        .insert(payload)
        .select()
        .single();

      if (error) {
        addToast('error', `Could not add flashcard: ${error.message}`);
        return null;
      }

      const created = data as Flashcard;
      setFlashcards((prev) => [created, ...prev]);
      addToast('success', 'Flashcard added.');
      return created;
    },
    [addToast, session]
  );

  const bulkAddFlashcards = useCallback(
    async (items: FlashcardInput[]): Promise<number> => {
      if (!session?.user || items.length === 0) return 0;
      const rows = items.map((item) => ({
        user_id: session.user.id,
        question: item.question.trim(),
        answer: item.answer.trim(),
        subject: item.subject.trim() || 'General',
        category: item.category.trim() || 'General',
        difficulty: item.difficulty,
      }));

      const { data, error } = await supabase.from('flashcards').insert(rows).select();
      if (error) {
        addToast('error', `Import failed: ${error.message}`);
        return 0;
      }

      const created = (data ?? []) as Flashcard[];
      setFlashcards((prev) => [...created, ...prev]);
      addToast('success', `Imported ${created.length} flashcard${created.length === 1 ? '' : 's'}.`);
      return created.length;
    },
    [addToast, session]
  );

  const updateFlashcard = useCallback(
    async (id: string, input: FlashcardInput): Promise<boolean> => {
      const { data, error } = await supabase
        .from('flashcards')
        .update({
          question: input.question.trim(),
          answer: input.answer.trim(),
          subject: input.subject.trim(),
          category: input.category.trim() || 'General',
          difficulty: input.difficulty,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        addToast('error', `Could not update flashcard: ${error.message}`);
        return false;
      }

      const updated = data as Flashcard;
      setFlashcards((prev) => prev.map((c) => (c.id === id ? updated : c)));
      addToast('success', 'Flashcard updated.');
      return true;
    },
    [addToast]
  );

  const deleteFlashcard = useCallback(
    async (id: string): Promise<boolean> => {
      const { error } = await supabase.from('flashcards').delete().eq('id', id);
      if (error) {
        addToast('error', `Could not delete flashcard: ${error.message}`);
        return false;
      }

      setFlashcards((prev) => prev.filter((c) => c.id !== id));
      addToast('success', 'Flashcard deleted. Past review logs were preserved.');
      return true;
    },
    [addToast]
  );

  const submitReview = useCallback(
    async (
      flashcardId: string,
      rating: ReviewRating,
      durationSeconds: number
    ): Promise<{ flashcard: Flashcard; review_log: ReviewLog } | null> => {
      const { data, error } = await supabase.rpc('record_flashcard_review', {
        p_flashcard_id: flashcardId,
        p_rating: rating,
        p_duration_seconds: Math.max(0, Math.min(3600, Math.round(durationSeconds))),
      });

      if (error) {
        addToast('error', `Could not save review: ${error.message}`);
        return null;
      }

      const result = data as { flashcard: Flashcard; review_log: ReviewLog };
      setFlashcards((prev) =>
        prev.map((c) => (c.id === result.flashcard.id ? result.flashcard : c))
      );
      setReviewLogs((prev) => [result.review_log, ...prev]);
      return result;
    },
    [addToast]
  );

  const restartRevisionSchedule = useCallback(
    async (scope: 'all' | 'weak_only'): Promise<number> => {
      const { data, error } = await supabase.rpc('restart_revision_schedule', {
        p_scope: scope,
      });

      if (error) {
        addToast('error', `Could not restart revision: ${error.message}`);
        return 0;
      }

      if (session?.user) {
        await fetchAllData(session.user.id);
      }

      const count = Number(data ?? 0);
      addToast(
        'success',
        count > 0
          ? `${count} card${count === 1 ? '' : 's'} queued for immediate revision.`
          : 'No matching cards found to re-queue.'
      );
      return count;
    },
    [addToast, fetchAllData, session]
  );

  const updateSettings = useCallback(
    async (
      patch: Partial<Pick<UserSettings, 'daily_goal_cards' | 'default_shuffle' | 'auto_advance' | 'show_keyboard_hints'>>
    ): Promise<boolean> => {
      if (!session?.user) return false;
      const base = settings ?? DEFAULT_SETTINGS(session.user.id);
      const next = {
        user_id: session.user.id,
        daily_goal_cards: patch.daily_goal_cards ?? base.daily_goal_cards,
        default_shuffle: patch.default_shuffle ?? base.default_shuffle,
        auto_advance: patch.auto_advance ?? base.auto_advance,
        show_keyboard_hints: patch.show_keyboard_hints ?? base.show_keyboard_hints,
      };

      const { data, error } = await supabase
        .from('user_settings')
        .upsert(next, { onConflict: 'user_id' })
        .select()
        .single();

      if (error) {
        addToast('error', `Could not save settings: ${error.message}`);
        return false;
      }

      setSettings(data as UserSettings);
      addToast('success', 'Settings saved.');
      return true;
    },
    [addToast, session, settings]
  );

  const refreshData = useCallback(async () => {
    if (session?.user) {
      await fetchAllData(session.user.id);
    }
  }, [fetchAllData, session]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      addToast('error', error.message);
      return;
    }
    addToast('info', 'Signed out.');
  }, [addToast]);

  return {
    session,
    user: session?.user ?? null,
    authLoading,
    dataLoading,
    isPasswordRecovery,
    setIsPasswordRecovery,
    flashcards,
    reviewLogs,
    settings: settings ?? (session?.user ? DEFAULT_SETTINGS(session.user.id) : null),
    toasts,
    addToast,
    dismissToast,
    addFlashcard,
    bulkAddFlashcards,
    updateFlashcard,
    deleteFlashcard,
    submitReview,
    restartRevisionSchedule,
    updateSettings,
    refreshData,
    signOut,
  };
}
