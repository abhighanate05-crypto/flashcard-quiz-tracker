import { useState } from 'react';
import { BookOpen, CheckCircle2, KeyRound, Loader2, Mail } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AuthScreenProps {
  isPasswordRecovery: boolean;
  onPasswordRecovered: () => void;
}

type AuthMode = 'signin' | 'signup' | 'forgot' | 'magic';

export function AuthScreen({ isPasswordRecovery, onPasswordRecovered }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL}`
      : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      if (isPasswordRecovery) {
        if (newPassword.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw error;
        setInfoMsg('Password updated! You are now signed in.');
        onPasswordRecovered();
        return;
      }

      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        throw new Error('Please enter your email address.');
      }

      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;
      } else if (mode === 'signup') {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;

        if (!data.session) {
          setInfoMsg(
            'Account created! Check your inbox for a confirmation link to activate your account, then sign in.'
          );
        }
      } else if (mode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email: trimmedEmail,
          options: { emailRedirectTo: redirectTo },
        });
        if (error) throw error;
        setInfoMsg('Sign-in link sent! Check your email inbox and open the link on this device.');
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo,
        });
        if (error) throw error;
        setInfoMsg('Password reset link sent! Check your email inbox.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 flex flex-col items-center justify-center">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20">
            <BookOpen className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            RecallDeck
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Flashcard Quiz &amp; Study Tracker with cloud sync
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          {isPasswordRecovery ? (
            <>
              <h2 className="text-lg font-bold text-slate-900">Set a new password</h2>
              <p className="mt-1 text-sm text-slate-600">
                Enter your new password below to finish recovering your account.
              </p>
            </>
          ) : (
            <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isPasswordRecovery ? (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@university.edu"
                      className="w-full rounded-xl border border-slate-200 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                    />
                  </div>
                </div>

                {(mode === 'signin' || mode === 'signup') && (
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">
                      Password
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                        className="w-full rounded-xl border border-slate-200 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isPasswordRecovery
                ? 'Save New Password'
                : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Free Account'
                    : mode === 'magic'
                      ? 'Send Magic Link'
                      : 'Send Password Reset Email'}
            </button>
          </form>

          {!isPasswordRecovery && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
              {mode !== 'magic' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('magic');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Sign in with Magic Link
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Back to password sign-in
                </button>
              )}

              {mode !== 'forgot' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="font-medium text-slate-500 hover:text-slate-800"
                >
                  Forgot password?
                </button>
              )}
            </div>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          Your flashcards, mastery progress, and review history are safely stored in Supabase.
        </p>
      </div>
    </div>
  );
}
