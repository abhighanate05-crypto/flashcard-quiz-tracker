import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
} from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';
import {
  exportFlashcardsCSV,
  exportFlashcardsJSON,
  triggerFileDownload,
} from '../lib/importExport';
import type { Flashcard, UserSettings } from '../types';

interface SettingsViewProps {
  userEmail: string;
  flashcards: Flashcard[];
  settings: UserSettings;
  onUpdateSettings: (
    patch: Partial<Pick<UserSettings, 'daily_goal_cards' | 'default_shuffle' | 'auto_advance' | 'show_keyboard_hints'>>
  ) => Promise<boolean>;
  onRestartRevision: (scope: 'all' | 'weak_only') => Promise<number>;
  onRefreshData: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  userEmail,
  flashcards,
  settings,
  onUpdateSettings,
  onRestartRevision,
  onRefreshData,
  onSignOut,
}: SettingsViewProps) {
  const [dailyGoal, setDailyGoal] = useState(settings.daily_goal_cards);
  const [defaultShuffle, setDefaultShuffle] = useState(settings.default_shuffle);
  const [keyboardHints, setKeyboardHints] = useState(settings.show_keyboard_hints);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [restarting, setRestarting] = useState(false);

  const pwa = usePwaInstall();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateSettings({
        daily_goal_cards: Math.max(1, Math.min(500, Number(dailyGoal) || 20)),
        default_shuffle: defaultShuffle,
        show_keyboard_hints: keyboardHints,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onRefreshData();
    } finally {
      setSyncing(false);
    }
  };

  const handleRestart = async (scope: 'all' | 'weak_only') => {
    setRestarting(true);
    try {
      await onRestartRevision(scope);
    } finally {
      setRestarting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure your study goals, revision schedule, mobile app installation, and account.
        </p>
      </div>

      {/* Study Preferences */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5"
      >
        <h2 className="text-base font-bold text-slate-900">Study Preferences</h2>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Daily Review Goal (cards per day)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={1}
              max={500}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-28 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500"
            />
            {[10, 20, 30, 50].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDailyGoal(preset)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  dailyGoal === preset
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {preset}/day
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-900">Shuffle cards by default</p>
            <p className="text-xs text-slate-500">
              Automatically randomize card order when opening Study mode.
            </p>
          </div>
          <input
            type="checkbox"
            checked={defaultShuffle}
            onChange={(e) => setDefaultShuffle(e.target.checked)}
            className="h-4 w-4 rounded accent-indigo-600"
          />
        </label>

        <label className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-900">Show keyboard shortcut hints</p>
            <p className="text-xs text-slate-500">
              Display Space / Arrow / 1–4 hints on desktop screens.
            </p>
          </div>
          <input
            type="checkbox"
            checked={keyboardHints}
            onChange={(e) => setKeyboardHints(e.target.checked)}
            className="h-4 w-4 rounded accent-indigo-600"
          />
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Preferences
          </button>
        </div>
      </form>

      {/* Revision Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Revision Schedule</h2>
          <p className="mt-1 text-xs text-slate-500">
            Re-queue cards for immediate revision without erasing any review counts or history records.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={restarting || flashcards.length === 0}
            onClick={() => void handleRestart('weak_only')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            Queue Weak &amp; Unmastered Cards
          </button>
          <button
            type="button"
            disabled={restarting || flashcards.length === 0}
            onClick={() => void handleRestart('all')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            Restart Revision for All Cards
          </button>
        </div>
      </section>

      {/* PWA Installation Guide */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Install App (PWA)</h2>
              <p className="text-xs text-slate-500">
                Use RecallDeck like a native app on Android, iPhone, iPad, or desktop.
              </p>
            </div>
          </div>

          {pwa.isInstalled && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Installed
            </span>
          )}
        </div>

        {pwa.canInstallPrompt && !pwa.isInstalled && (
          <button
            type="button"
            onClick={() => void pwa.promptInstall()}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Smartphone className="h-4 w-4" />
            Install RecallDeck on This Device
          </button>
        )}

        <div className="grid gap-3 sm:grid-cols-2 text-xs text-slate-600">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <p className="font-bold text-slate-800">Android (Chrome / Edge)</p>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              <li>Open the app URL in Chrome or Edge.</li>
              <li>Tap the browser menu (⋮) and choose &ldquo;Install app&rdquo; or &ldquo;Add to Home screen&rdquo;.</li>
              <li>Confirm Install to launch fullscreen from your home screen.</li>
            </ol>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <p className="font-bold text-slate-800">iPhone &amp; iPad (Safari)</p>
            <ol className="mt-2 list-decimal space-y-1 pl-4">
              <li>Open the app URL in Safari.</li>
              <li>Tap the Share icon (square with upward arrow).</li>
              <li>Scroll down and tap &ldquo;Add to Home Screen&rdquo;, then tap Add.</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Account & Backup */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Account &amp; Cloud Sync</h2>
            <p className="text-xs text-slate-500">Signed in as {userEmail}</p>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSync()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync Now
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={flashcards.length === 0}
              onClick={() =>
                triggerFileDownload(
                  'recalldeck-backup.json',
                  exportFlashcardsJSON(flashcards),
                  'application/json'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Backup (JSON)
            </button>
            <button
              type="button"
              disabled={flashcards.length === 0}
              onClick={() =>
                triggerFileDownload(
                  'recalldeck-backup.csv',
                  exportFlashcardsCSV(flashcards),
                  'text/csv;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export Backup (CSV)
            </button>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </section>
    </div>
  );
}
