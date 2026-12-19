import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  ALLOWED_OWNER_EMAIL,
  getCachedFirebaseIdToken,
  getCachedGmailAccessToken,
  googleSignInForGmail,
  initGmailAuth,
  logoutGmailAuth,
} from '../utils/gmailAuth';

interface OwnerLockStatus {
  targetEmail: string;
  smtpConfigured: boolean;
  requiresAccessKey: boolean;
}

interface OwnerDashboardData {
  usage: {
    aiChatCalls: number;
    songSearches: number;
    songPlays: number;
    mlRuns: number;
    visionAnalyses: number;
    nlpAnalyses: number;
    photoEdits: number;
    studioDocsGenerated?: number;
    startedAt: string;
  };
  totalUnits: number;
}

export function OwnerPanel() {
  const [lockStatus, setLockStatus] = useState<OwnerLockStatus | null>(null);
  const [ownerToken, setOwnerToken] = useState<string>('');

  // Gmail OTP Lock State (strictly for Mere Paas / Owner Console)
  const [signedInEmail, setSignedInEmail] = useState('');
  const [googleToken, setGoogleToken] = useState('');
  const [firebaseIdToken, setFirebaseIdToken] = useState('');
  const [needsGoogleSignIn, setNeedsGoogleSignIn] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [authError, setAuthError] = useState('');

  const [otpInput, setOtpInput] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  const [dashboard, setDashboard] = useState<OwnerDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);

  const autoSmtpAttemptedRef = useRef(false);
  const otpInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = initGmailAuth(
      (user, token, idToken) => {
        setSignedInEmail(user.email || '');
        setGoogleToken(token);
        setFirebaseIdToken(idToken);
        setNeedsGoogleSignIn(false);
      },
      () => {
        setSignedInEmail('');
        setGoogleToken('');
        setFirebaseIdToken('');
        setNeedsGoogleSignIn(true);
      }
    );
    return () => unsub();
  }, []);

  const sendCodeViaSmtp = useCallback(async (emailLabel: string) => {
    setIsSendingCode(true);
    setAuthError('');
    try {
      const res = await fetch('/api/owner/send-smtp-code', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Email code bhejne mein dikkat aa gayi.');
      }
      setCodeSent(true);
      setStatusMessage(
        `${data.targetEmail || emailLabel} par 6-digit Owner Code send ho gaya hai! Apna Gmail check karein.`
      );
      window.setTimeout(() => otpInputRef.current?.focus(), 100);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Code bhejne mein error.');
    } finally {
      setIsSendingCode(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/owner/lock-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: OwnerLockStatus | null) => {
        if (cancelled || !data) return;
        setLockStatus(data);
        if (data.smtpConfigured && !autoSmtpAttemptedRef.current && !ownerToken) {
          autoSmtpAttemptedRef.current = true;
          sendCodeViaSmtp(data.targetEmail);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ownerToken, sendCodeViaSmtp]);

  const fetchDashboard = useCallback(async (token: string) => {
    if (!token) return;
    setDashLoading(true);
    try {
      const res = await fetch('/api/owner/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setOwnerToken('');
        setDashboard(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as OwnerDashboardData;
        setDashboard(data);
      }
    } catch {
      // ignore
    } finally {
      setDashLoading(false);
    }
  }, []);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError('');
    try {
      const result = await googleSignInForGmail();
      setSignedInEmail(result.user.email || '');
      setGoogleToken(result.accessToken);
      setFirebaseIdToken(result.idToken);
      setNeedsGoogleSignIn(false);
      setConfirmSendOpen(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-blocked')) {
        setAuthError(
          'Browser ne popup block kar diya hai. Popup allow karein ya naye tab mein kholein.'
        );
      } else if (msg.includes('popup-closed-by-user')) {
        setAuthError('Google sign-in popup band ho gaya. Dobara Sign in with Google par click karein.');
      } else {
        setAuthError(msg || 'Google sign-in fail ho gaya.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleConfirmSendGmailCode = async () => {
    const token = googleToken || getCachedGmailAccessToken();
    const idToken = firebaseIdToken || getCachedFirebaseIdToken();
    if (!token || !idToken) {
      setConfirmSendOpen(false);
      setNeedsGoogleSignIn(true);
      setAuthError(`Sirf ${ALLOWED_OWNER_EMAIL} se Sign in with Google karein.`);
      return;
    }

    setIsSendingCode(true);
    setAuthError('');
    try {
      const res = await fetch('/api/owner/send-gmail-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Firebase-Id-Token': idToken,
        },
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        await logoutGmailAuth().catch(() => {});
        setGoogleToken('');
        setFirebaseIdToken('');
        setNeedsGoogleSignIn(true);
        setConfirmSendOpen(false);
        throw new Error(data.error || 'Gmail permission expire ho gayi. Dobara Sign in with Google karein.');
      }
      if (!res.ok) {
        throw new Error(data.error || 'Gmail code bhejne mein dikkat aa gayi.');
      }
      setConfirmSendOpen(false);
      setCodeSent(true);
      setStatusMessage(
        `${data.targetEmail || 'onlyone121121@gmail.com'} par 6-digit Owner Code bhej diya gaya hai!`
      );
      window.setTimeout(() => otpInputRef.current?.focus(), 100);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Email send error.');
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = otpInput.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setAuthError('Poora 6-digit Gmail verification code dalein.');
      return;
    }

    setIsVerifying(true);
    setAuthError('');
    try {
      const res = await fetch('/api/owner/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          ownerKey: lockStatus?.requiresAccessKey ? keyInput.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Code verify nahi ho paya.');
      }
      setOtpInput('');
      setKeyInput('');
      setOwnerToken(data.token);
      await fetchDashboard(data.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Verification error.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleLockVault = () => {
    setOwnerToken('');
    setDashboard(null);
    setOtpInput('');
    setKeyInput('');
    setGoogleToken('');
    setFirebaseIdToken('');
    setCodeSent(false);
    setStatusMessage('');
    autoSmtpAttemptedRef.current = false;
    logoutGmailAuth().catch(() => {});
  };

  const targetEmail = lockStatus?.targetEmail || 'onlyone121121@gmail.com';
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;

  if (!ownerToken) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-5 px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#E5E8F0] bg-white/95 p-6 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA] dark:bg-[#6366F1]/15 dark:text-[#818CF8]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-semibold text-[#111827] dark:text-white">
                Mere Paas — Owner Verification
              </h1>
              <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
                Sirf Owner Console kholne ke liye <strong className="font-mono">{targetEmail}</strong> par code bhejein
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-3.5 py-2.5 dark:border-[#232A3E] dark:bg-[#0B0E17]">
            <Mail className="h-4 w-4 shrink-0 text-[#4338CA] dark:text-[#818CF8]" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-[#525B6D] dark:text-[#94A3B8]">
                Owner Verification Gmail
              </p>
              <p className="truncate font-mono text-xs font-semibold text-[#111827] dark:text-white">
                {targetEmail}
              </p>
            </div>
          </div>

          {/* Step 1: Send 6-Digit Code to Owner Gmail */}
          <div className="mt-4 space-y-3">
            {!lockStatus ? (
              <div className="flex items-center justify-center gap-2 py-3 text-xs text-[#525B6D] dark:text-[#94A3B8]">
                <Loader2 className="h-4 w-4 animate-spin text-[#4338CA]" />
                <span>Checking verification status...</span>
              </div>
            ) : lockStatus.smtpConfigured ? (
              <button
                type="button"
                onClick={() => sendCodeViaSmtp(targetEmail)}
                disabled={isSendingCode}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#EEF2FF] px-4 text-xs font-medium text-[#3730A3] hover:bg-[#E0E7FF] disabled:opacity-50 dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]"
              >
                {isSendingCode ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span>
                  {isSendingCode
                    ? 'Code bheja ja raha hai...'
                    : codeSent
                    ? 'Dubara Owner Code Bhejein'
                    : `${targetEmail} par Code Bhejein`}
                </span>
              </button>
            ) : needsGoogleSignIn ? (
              <div className="space-y-2.5">
                <p className="text-xs leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
                  Sirf <strong className="font-mono text-[#111827] dark:text-white">{targetEmail}</strong> se
                  Sign in karein — kisi doosre Gmail par code nahi jayega:
                </p>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button flex min-h-[44px] w-full items-center justify-center gap-3 rounded-xl border border-[#dadce0] bg-white px-4 py-2.5 text-sm font-medium text-[#1f1f1f] shadow-xs transition-colors hover:bg-[#f8faff] disabled:opacity-50 dark:border-[#374151] dark:bg-[#1f2437] dark:text-white dark:hover:bg-[#282e45]"
                >
                  <div className="gsi-material-button-icon h-5 w-5 shrink-0">
                    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="block h-full w-full">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isSigningIn ? 'Connecting Google...' : 'Sign in with Google'}
                  </span>
                </button>
                {inIframe && (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-1.5 text-[11px] font-medium text-[#4338CA] hover:underline dark:text-[#A5B4FC]"
                  >
                    <span>Agar popup na khule to naye tab mein kholein</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-3 py-2 text-xs dark:border-[#232A3E] dark:bg-[#0B0E17]">
                  <span className="truncate text-[#525B6D] dark:text-[#CBD5E1]">
                    Connected: <strong className="text-[#111827] dark:text-white">{signedInEmail || 'Google Account'}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      logoutGmailAuth().catch(() => {});
                      setGoogleToken('');
                      setFirebaseIdToken('');
                      setNeedsGoogleSignIn(true);
                      setConfirmSendOpen(false);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#DC2626] hover:underline"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>Change</span>
                  </button>
                </div>

                {confirmSendOpen ? (
                  <div className="space-y-3 rounded-xl border border-[#4338CA]/35 bg-[#EEF2FF]/80 p-3.5 dark:border-[#6366F1]/40 dark:bg-[#6366F1]/15">
                    <p className="text-xs font-medium leading-relaxed text-[#1E1B4B] dark:text-[#E0E7FF]">
                      Confirm Email Send: Kya aap apne Gmail se{' '}
                      <span className="font-mono font-semibold">{targetEmail}</span> par 6-digit Owner Code
                      bhejna chahte hain?
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleConfirmSendGmailCode}
                        disabled={isSendingCode}
                        className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#4338CA] px-3 text-xs font-medium text-white hover:bg-[#3730A3] disabled:opacity-50 dark:bg-[#6366F1]"
                      >
                        {isSendingCode ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Mail className="h-3.5 w-3.5" />
                        )}
                        <span>{isSendingCode ? 'Sending...' : 'Confirm & Send Code'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmSendOpen(false)}
                        disabled={isSendingCode}
                        className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#CBD2E1] bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#F1F3F9] dark:border-[#2E3856] dark:bg-[#131724] dark:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmSendOpen(true)}
                    disabled={isSendingCode}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#EEF2FF] px-4 text-xs font-medium text-[#3730A3] hover:bg-[#E0E7FF] disabled:opacity-50 dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]"
                  >
                    <Mail className="h-4 w-4" />
                    <span>{codeSent ? 'Dubara Code Bhejein' : `${targetEmail} par Code Bhejein`}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {statusMessage && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{statusMessage}</span>
            </div>
          )}

          {authError && (
            <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
              {authError}
            </p>
          )}

          {/* Step 2: Enter 6-Digit Code (+ optional Owner Key if set in Secrets) */}
          <form onSubmit={handleVerifySubmit} className="mt-5 space-y-3 border-t border-[#E5E8F0] pt-5 dark:border-[#232A3E]">
            {lockStatus?.requiresAccessKey && (
              <div>
                <label className="block text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]">
                  Owner Access Key
                </label>
                <input
                  type="password"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="Apna Owner Key dalein..."
                  autoComplete="off"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-3.5 font-mono text-sm text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="owner-gmail-otp"
                className="block text-xs font-medium text-[#525B6D] dark:text-[#94A3B8]"
              >
                Gmail par aaya 6-Digit Code likhein
              </label>
              <input
                ref={otpInputRef}
                id="owner-gmail-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="mt-1 min-h-[48px] w-full rounded-xl border border-[#E5E8F0] bg-[#F8FAFC] px-4 text-center font-mono text-2xl font-semibold tracking-[0.35em] text-[#111827] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifying || otpInput.replace(/\D/g, '').length !== 6}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-4 text-sm font-medium text-white hover:bg-[#3730A3] disabled:opacity-50 dark:bg-[#6366F1]"
            >
              {isVerifying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>{isVerifying ? 'Verify ho raha hai...' : 'Verify Code & Unlock Mere Paas'}</span>
            </button>
          </form>

          <p className="mt-4 text-[11px] leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
            Baaki sabhi users ke liye Smart Zone app bina kisi code ke seedha download aur open hota hai — yeh
            Gmail code sirf aapke private <strong>Mere Paas</strong> owner workspace ke liye hai.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 backdrop-blur-md dark:border-[#232A3E] dark:bg-[#131724]/95">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA] dark:bg-[#6366F1]/15 dark:text-[#818CF8]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold text-[#111827] dark:text-white">
              Mere Paas — Private Owner Console
            </h1>
            <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">
              Verified via {targetEmail} · Real-time usage monitoring &amp; live update control
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchDashboard(ownerToken)}
            disabled={dashLoading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] px-3 text-xs font-medium text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${dashLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleLockVault}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-3 text-xs font-medium text-white hover:bg-[#B91C1C]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Lock</span>
          </button>
        </div>
      </div>

      {dashboard && (
        <>
          {/* Live Usage Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#E5E8F0] bg-white/95 p-4 dark:border-[#232A3E] dark:bg-[#131724]/95">
              <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">Total App Interactions</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#111827] dark:text-white tabular-nums">
                {dashboard.totalUnits}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E5E8F0] bg-white/95 p-4 dark:border-[#232A3E] dark:bg-[#131724]/95">
              <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">AI Chat &amp; ML Runs</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#111827] dark:text-white tabular-nums">
                {dashboard.usage.aiChatCalls +
                  dashboard.usage.mlRuns +
                  dashboard.usage.visionAnalyses +
                  dashboard.usage.nlpAnalyses}
              </p>
            </div>
            <div className="rounded-2xl border border-[#E5E8F0] bg-white/95 p-4 dark:border-[#232A3E] dark:bg-[#131724]/95">
              <p className="text-xs text-[#525B6D] dark:text-[#94A3B8]">Songs &amp; Photo Uses</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#111827] dark:text-white tabular-nums">
                {dashboard.usage.songSearches +
                  dashboard.usage.songPlays +
                  dashboard.usage.photoEdits}
              </p>
            </div>
          </div>

          {/* Breakdown & Live Update Info */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="space-y-3 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 dark:border-[#232A3E] dark:bg-[#131724]/95">
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                Feature Usage Breakdown
              </h2>
              <div className="divide-y divide-[#E5E8F0] text-sm dark:divide-[#232A3E]">
                {[
                  { label: 'AI Chat Requests', val: dashboard.usage.aiChatCalls },
                  { label: 'Paper, Thesis & Book Docs', val: dashboard.usage.studioDocsGenerated ?? 0 },
                  { label: 'Machine Learning Runs', val: dashboard.usage.mlRuns },
                  { label: 'Computer Vision Detections', val: dashboard.usage.visionAnalyses },
                  { label: 'NLP Text Analyses', val: dashboard.usage.nlpAnalyses },
                  { label: 'Song Searches', val: dashboard.usage.songSearches },
                  { label: 'Full Song Plays (100x–1000x Booster)', val: dashboard.usage.songPlays },
                  { label: 'Photo Studio Edits', val: dashboard.usage.photoEdits },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between py-2.5">
                    <span className="text-[#525B6D] dark:text-[#CBD5E1]">{row.label}</span>
                    <span className="font-mono font-semibold text-[#111827] dark:text-white tabular-nums">
                      {row.val}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-[#E5E8F0] bg-white/95 p-5 dark:border-[#232A3E] dark:bg-[#131724]/95">
              <h2 className="font-display text-base font-semibold text-[#111827] dark:text-white">
                Smart Zone App Sync &amp; Status
              </h2>
              <div className="space-y-2.5 text-xs leading-relaxed text-[#525B6D] dark:text-[#CBD5E1]">
                <p>
                  • <strong className="text-[#111827] dark:text-white">Direct Download for Users:</strong> Sabhi
                  users ke liye Smart Zone bina kisi login ya Gmail code ke seedha install aur use ho jata hai.
                </p>
                <p>
                  • <strong className="text-[#111827] dark:text-white">Auto Live Updates:</strong> Jab aap
                  nayi update publish karte hain, sabhi installed PC aur Mobile apps automatic background
                  update check karke naye version par update ho jaati hain.
                </p>
                <p>
                  • <strong className="text-[#111827] dark:text-white">Server Uptime Since:</strong>{' '}
                  <span className="font-mono">
                    {new Date(dashboard.usage.startedAt).toLocaleString('hi-IN')}
                  </span>
                </p>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
