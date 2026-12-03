import React, { useState } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { UserProfile } from '../types';

export function SignInPage() {
  const { navigate, signInWithToken, signInAsPilotMember } = useAuth();
  const [mode, setMode] = useState<'signin' | 'register' | 'otp' | 'recover'>('signin');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [locality, setLocality] = useState('Indiranagar');
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState('');
  const [previewResetToken, setPreviewResetToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSignin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: { emailOrPhone, password },
      });
      signInWithToken(res.token, res.user);
      navigate('/');
    } catch (err) {
      if (err instanceof ApiError && err.data.requiresVerification) {
        setPreviewOtp(typeof err.data.verificationPreviewCode === 'string' ? err.data.verificationPreviewCode : null);
        setMode('otp');
        setInfo('Enter the 6-digit verification code sent to activate your account.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string; emailOrPhone: string; verificationPreviewCode?: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: { displayName, emailOrPhone, password, locality },
        }
      );
      setPreviewOtp(res.verificationPreviewCode || null);
      setInfo(res.message);
      setMode('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/verify-otp', {
        method: 'POST',
        body: { emailOrPhone, code: otpCode },
      });
      signInWithToken(res.token, res.user);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    setError(null);
    setInfo(null);
    try {
      const res = await apiRequest<{ message: string; verificationPreviewCode?: string }>('/api/auth/resend-otp', {
        method: 'POST',
        body: { emailOrPhone },
      });
      if (res.verificationPreviewCode) setPreviewOtp(res.verificationPreviewCode);
      setInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend code.');
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string; resetPreviewToken?: string }>('/api/auth/request-reset', {
        method: 'POST',
        body: { emailOrPhone },
      });
      setInfo(res.message);
      if (res.resetPreviewToken) setPreviewResetToken(res.resetPreviewToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request reset.');
    } finally {
      setBusy(false);
    }
  };

  const handleConsumeReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { token: resetToken, newPassword },
      });
      setInfo(res.message);
      setMode('signin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  };

  const handlePilotDemo = async () => {
    setBusy(true);
    try {
      await signInAsPilotMember();
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo sign-in unavailable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 bg-light-surface text-light-on-surface">
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 font-label text-label-md text-light-on-surface-variant hover:text-light-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Browse</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-light-primary text-light-on-primary">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                handshake
              </span>
            </span>
            <span className="font-headline text-title-lg text-light-on-surface">ShareThings</span>
          </div>
        </div>

        <div className="rounded-xl bg-light-surface-container-lowest p-6 sm:p-8 shadow-[0_6px_24px_rgba(28,27,29,0.08)] flex flex-col gap-5">
          {(mode === 'signin' || mode === 'register') && (
            <div className="flex gap-2 bg-light-surface-container-low p-1 rounded-full">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setInfo(null);
                }}
                className={`flex-1 rounded-full py-2 font-label text-label-md transition-colors cursor-pointer ${
                  mode === 'signin' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setInfo(null);
                }}
                className={`flex-1 rounded-full py-2 font-label text-label-md transition-colors cursor-pointer ${
                  mode === 'register' ? 'bg-light-primary text-light-on-primary' : 'text-light-on-surface-variant'
                }`}
              >
                Create account
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-light-error-container p-3 font-body text-body-sm text-light-on-error-container">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-lg bg-light-tertiary-container/15 p-3 font-body text-body-sm text-light-tertiary">
              {info}
            </div>
          )}

          {mode === 'signin' && (
            <form onSubmit={(e) => void handleSignin(e)} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="signin-email" className="font-label text-label-md text-light-on-surface">
                  Email or phone
                </label>
                <input
                  id="signin-email"
                  type="text"
                  required
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  placeholder="meera@neighbourhood.in or +91 98450 11204"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="signin-pass" className="font-label text-label-md text-light-on-surface">
                  Password
                </label>
                <input
                  id="signin-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="mt-1 w-full rounded-full bg-light-primary py-3 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container transition-colors disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Signing in...' : 'Sign in'}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('recover');
                    setError(null);
                    setInfo(null);
                  }}
                  className="font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <div className="pt-3 border-t border-light-outline-variant/40 flex flex-col gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePilotDemo()}
                  className="w-full rounded-full bg-light-surface-container-low py-2.5 font-label text-label-md text-light-primary hover:bg-light-surface-variant transition-colors cursor-pointer"
                >
                  Sign in as Meera Nair (Pilot Member)
                </button>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={(e) => void handleRegister(e)} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-name" className="font-label text-label-md text-light-on-surface">
                  Display name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Arjun Verma"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-email" className="font-label text-label-md text-light-on-surface">
                  Email or phone for verification
                </label>
                <input
                  id="reg-email"
                  type="text"
                  required
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  placeholder="arjun@example.in or +91 98450 12345"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="reg-pass" className="font-label text-label-md text-light-on-surface">
                    Password
                  </label>
                  <input
                    id="reg-pass"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="reg-loc" className="font-label text-label-md text-light-on-surface">
                    Neighbourhood
                  </label>
                  <input
                    id="reg-loc"
                    type="text"
                    required
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md focus:border-light-primary focus:ring-light-primary"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="mt-2 w-full rounded-full bg-light-primary py-3 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container transition-colors disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Creating account...' : 'Send verification code'}
              </button>
            </form>
          )}

          {mode === 'otp' && (
            <form onSubmit={(e) => void handleVerifyOtp(e)} className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm text-light-on-surface">Verify your account</h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Enter the 6-digit verification code sent to <span className="font-label">{emailOrPhone}</span>.
              </p>
              {previewOtp && (
                <div className="rounded-lg bg-light-surface-container-low p-3 font-body text-body-sm text-light-on-surface-variant">
                  Pilot verification code delivery preview:{' '}
                  <span className="font-mono text-light-primary font-semibold">{previewOtp}</span>
                </div>
              )}
              <input
                type="text"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="482910"
                className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-headline-sm text-center tracking-widest focus:border-light-primary focus:ring-light-primary"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-light-primary py-3 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                Verify &amp; continue
              </button>
              <div className="flex justify-between text-label-sm">
                <button type="button" onClick={() => void handleResendOtp()} className="text-light-primary hover:underline cursor-pointer">
                  Resend code
                </button>
                <button type="button" onClick={() => setMode('signin')} className="text-light-on-surface-variant hover:underline cursor-pointer">
                  Back to sign in
                </button>
              </div>
            </form>
          )}

          {mode === 'recover' && (
            <div className="flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm text-light-on-surface">Reset password</h2>
              <form onSubmit={(e) => void handleRequestReset(e)} className="flex flex-col gap-3">
                <input
                  type="text"
                  required
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  placeholder="Registered email or phone"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md"
                />
                <button
                  type="submit"
                  className="rounded-full bg-light-surface-container-low py-2.5 font-label text-label-md text-light-primary hover:bg-light-surface-variant cursor-pointer"
                >
                  Request reset token
                </button>
              </form>
              {previewResetToken && (
                <div className="rounded-lg bg-light-surface-container-low p-3 font-mono text-mono-sm break-all">
                  Token: {previewResetToken}
                </div>
              )}
              <form onSubmit={(e) => void handleConsumeReset(e)} className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant/40">
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-mono text-mono-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="rounded-lg border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md"
                />
                <button
                  type="submit"
                  className="rounded-full bg-light-primary py-2.5 font-label text-label-md text-light-on-primary cursor-pointer"
                >
                  Update password
                </button>
              </form>
              <button type="button" onClick={() => setMode('signin')} className="font-label text-label-sm text-light-on-surface-variant hover:underline self-start cursor-pointer">
                Back to sign in
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
