import { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  GraduationCap,
  History,
  LayoutDashboard,
  Layers,
  Loader2,
  Settings,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { DashboardView } from './components/DashboardView';
import { FlashcardsView } from './components/FlashcardsView';
import { HistoryView } from './components/HistoryView';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { StudyView } from './components/StudyView';
import { ToastContainer } from './components/ToastContainer';
import { useStudyStore } from './hooks/useStudyStore';
import { SAMPLE_DECK_ITEMS } from './lib/importExport';
import { isSupabaseConfigured } from './lib/supabase';
import type { NavTab, StudyMode } from './types';

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'flashcards', label: 'Flashcards', icon: Layers },
  { id: 'study', label: 'Study', icon: GraduationCap },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'history', label: 'History', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function App() {
  const store = useStudyStore();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [studyMode, setStudyMode] = useState<StudyMode>('due');
  const [studySubject, setStudySubject] = useState<string>('all');
  const [addingStarterDeck, setAddingStarterDeck] = useState(false);

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Missing Supabase Configuration</h1>
          <p className="mt-2 text-sm text-slate-600">
            Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in your environment to start RecallDeck.
          </p>
        </div>
      </div>
    );
  }

  if (store.authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium text-slate-600">Loading RecallDeck...</p>
      </div>
    );
  }

  if (!store.session || !store.user || store.isPasswordRecovery) {
    return (
      <>
        <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
        <AuthScreen
          isPasswordRecovery={store.isPasswordRecovery}
          onPasswordRecovered={() => store.setIsPasswordRecovery(false)}
        />
      </>
    );
  }

  const handleStartStudy = (mode: StudyMode, subject = 'all') => {
    setStudyMode(mode);
    setStudySubject(subject);
    setActiveTab('study');
  };

  const handleAddStarterDeck = async () => {
    setAddingStarterDeck(true);
    try {
      await store.bulkAddFlashcards(SAMPLE_DECK_ITEMS);
    } finally {
      setAddingStarterDeck(false);
    }
  };

  const currentSettings = store.settings ?? {
    user_id: store.user.id,
    daily_goal_cards: 20,
    default_shuffle: false,
    auto_advance: false,
    show_keyboard_hints: true,
    updated_at: new Date().toISOString(),
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-200 md:bg-white md:sticky md:top-0 md:h-screen">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
              RecallDeck
            </span>
            <p className="text-[11px] font-medium text-slate-500">Study Tracker</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4 text-xs text-slate-500">
          <p className="truncate font-medium text-slate-700">{store.user.email}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {store.flashcards.length} cards · {store.reviewLogs.length} reviews
          </p>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm md:hidden pt-safe">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <BookOpen className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-extrabold text-slate-900">
            RecallDeck
          </span>
        </div>
        {store.dataLoading && <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />}
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 md:pb-10">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
          {store.dataLoading && store.flashcards.length === 0 && store.reviewLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
              <p className="text-sm text-slate-500">Syncing your flashcards and study records...</p>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  flashcards={store.flashcards}
                  reviewLogs={store.reviewLogs}
                  settings={currentSettings}
                  onNavigate={setActiveTab}
                  onStartStudy={handleStartStudy}
                  onRestartRevision={store.restartRevisionSchedule}
                  onAddStarterDeck={handleAddStarterDeck}
                  addingStarterDeck={addingStarterDeck}
                />
              )}

              {activeTab === 'flashcards' && (
                <FlashcardsView
                  flashcards={store.flashcards}
                  onAdd={store.addFlashcard}
                  onBulkAdd={store.bulkAddFlashcards}
                  onUpdate={store.updateFlashcard}
                  onDelete={store.deleteFlashcard}
                  onStudyFiltered={(subj) => handleStartStudy('all', subj ?? 'all')}
                  onAddStarterDeck={handleAddStarterDeck}
                  addingStarterDeck={addingStarterDeck}
                />
              )}

              {activeTab === 'study' && (
                <StudyView
                  flashcards={store.flashcards}
                  settings={currentSettings}
                  initialMode={studyMode}
                  initialSubject={studySubject}
                  onSubmitReview={store.submitReview}
                  onRestartRevision={store.restartRevisionSchedule}
                  onGoToFlashcards={() => setActiveTab('flashcards')}
                />
              )}

              {activeTab === 'progress' && (
                <ProgressView
                  flashcards={store.flashcards}
                  reviewLogs={store.reviewLogs}
                  settings={currentSettings}
                />
              )}

              {activeTab === 'history' && (
                <HistoryView
                  flashcards={store.flashcards}
                  reviewLogs={store.reviewLogs}
                  onReviseWeakSubject={(subj) => handleStartStudy('weak', subj ?? 'all')}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  userEmail={store.user.email ?? 'Signed-in student'}
                  flashcards={store.flashcards}
                  settings={currentSettings}
                  onUpdateSettings={store.updateSettings}
                  onRestartRevision={store.restartRevisionSchedule}
                  onRefreshData={store.refreshData}
                  onSignOut={store.signOut}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-6 border-t border-slate-200 bg-white/95 backdrop-blur-sm md:hidden pb-safe"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-2 text-[10px] font-semibold transition ${
                isActive ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              <Icon className="mb-0.5 h-5 w-5" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
