import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Crown,
  UserPlus,
  LogIn,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Globe2,
  UserCheck,
  Shield,
} from 'lucide-react';
import { INITIAL_LANGUAGES, User } from '../types';

export type AuthModalTab = 'login' | 'register' | 'founder';
type PortalType = 'user' | 'admin';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: AuthModalTab;
  onClose: () => void;
  onAuthenticated: (token: string, user: User) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialTab = 'login',
  onClose,
  onAuthenticated,
}) => {
  const [portal, setPortal] = useState<PortalType>(initialTab === 'founder' ? 'admin' : 'user');
  const [userTab, setUserTab] = useState<'login' | 'register'>(
    initialTab === 'register' ? 'register' : 'login'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  // Server auth capabilities
  const [needsFounderSetup, setNeedsFounderSetup] = useState(false);
  const [founderEnvConfigured, setFounderEnvConfigured] = useState(false);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [gisReady, setGisReady] = useState(false);

  // User Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // User Register fields
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [primaryLanguage, setPrimaryLanguage] = useState('en');
  const [location, setLocation] = useState('');

  // Admin / Founder fields
  const [adminEmail, setAdminEmail] = useState('girmaiclogic2018@gmail.com');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPortal(initialTab === 'founder' ? 'admin' : 'user');
    setUserTab(initialTab === 'register' ? 'register' : 'login');
    setError(null);
    setInfo(null);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/auth/config')
      .then((res) => res.json())
      .then((data) => {
        setNeedsFounderSetup(Boolean(data.needsFounderSetup));
        setFounderEnvConfigured(Boolean(data.founderEnvConfigured));
        setGoogleClientId(data.googleClientId || null);
      })
      .catch(() => {});
  }, [isOpen]);

  // Load Google Identity Services script on demand ONLY when GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    if (!isOpen || !googleClientId) return;
    if (window.google?.accounts?.id) {
      setGisReady(true);
      return;
    }
    const existing = document.getElementById('google-gsi-client');
    if (existing) {
      existing.addEventListener('load', () => setGisReady(true));
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => setGisReady(true);
    document.head.appendChild(script);
  }, [isOpen, googleClientId]);

  const handleGoogleCredential = useCallback(
    async (credential: string, targetPortal: PortalType) => {
      setError(null);
      setInfo(null);
      setLoading(true);
      try {
        const res = await fetch('/api/auth/google', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            credential,
            portal: targetPortal,
            primaryLanguage,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Google sign-in failed.');
          return;
        }
        onAuthenticated(data.token, data.user);
        onClose();
      } catch {
        setError('Network error while verifying your Google account.');
      } finally {
        setLoading(false);
      }
    },
    [onAuthenticated, onClose, primaryLanguage]
  );

  // Render Google Identity button whenever portal/tab changes and GIS is ready
  useEffect(() => {
    if (!isOpen || !gisReady || !googleClientId || !googleBtnRef.current) return;
    const gsi = window.google?.accounts?.id;
    if (!gsi) return;

    googleBtnRef.current.innerHTML = '';
    gsi.initialize({
      client_id: googleClientId,
      callback: (resp) => {
        if (resp?.credential) {
          handleGoogleCredential(resp.credential, portal);
        } else {
          setError('Google did not return a valid sign-in credential.');
        }
      },
      auto_select: false,
    });
    gsi.renderButton(googleBtnRef.current, {
      theme: 'filled_black',
      size: 'large',
      shape: 'pill',
      width: 340,
      text: portal === 'admin' ? 'signin_with' : userTab === 'register' ? 'signup_with' : 'continue_with',
    });
  }, [isOpen, gisReady, googleClientId, portal, userTab, handleGoogleCredential]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to sign in.');
        return;
      }
      onAuthenticated(data.token, data.user);
      onClose();
    } catch {
      setError('Network error while signing in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          username,
          email: regEmail,
          password: regPassword,
          primaryLanguage,
          location,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to create account.');
        return;
      }
      onAuthenticated(data.token, data.user);
      onClose();
    } catch {
      setError('Network error while creating account.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (needsFounderSetup) {
      if (adminPassword.length < 10) {
        setError('Founder password must be at least 10 characters.');
        return;
      }
      if (adminPassword !== adminConfirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = needsFounderSetup ? '/api/auth/founder-claim' : '/api/auth/founder-login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Admin authentication failed.');
        if (data.needsFounderSetup) setNeedsFounderSetup(true);
        return;
      }
      setNeedsFounderSetup(false);
      onAuthenticated(data.token, data.user);
      onClose();
    } catch {
      setError('Network error during Admin authentication.');
    } finally {
      setLoading(false);
    }
  };

  const renderGoogleSection = (label: string) => (
    <div className="space-y-2">
      {googleClientId ? (
        <div className="flex flex-col items-center">
          <div ref={googleBtnRef} className="min-h-[42px] flex items-center justify-center w-full" />
        </div>
      ) : (
        <button
          type="button"
          onClick={() =>
            setInfo(
              'One-tap Google Sign-In activates automatically once GOOGLE_CLIENT_ID is added in Settings → Secrets. You can sign in or register with your Gmail address and password below right now.'
            )
          }
          className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-white/95 hover:bg-white text-slate-900 font-semibold text-xs border border-slate-200 transition shadow-sm"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.82z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.11A12 12 0 0 0 12 24z" />
            <path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l3.99-3.11z" />
            <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l3.99 3.11C6.22 6.88 8.87 4.77 12 4.77z" />
          </svg>
          <span>{label}</span>
        </button>
      )}
      <div className="flex items-center gap-2 text-[10px] text-slate-500 uppercase tracking-wider">
        <span className="h-px flex-1 bg-slate-800" />
        <span>or use email & password</span>
        <span className="h-px flex-1 bg-slate-800" />
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div
          className={`p-4 border-b flex items-center justify-between ${
            portal === 'admin'
              ? 'bg-gradient-to-r from-amber-950/60 via-slate-950 to-indigo-950/60 border-amber-500/30'
              : 'bg-slate-950/90 border-slate-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl border ${
                portal === 'admin'
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-sky-500/20 border-sky-500/30 text-sky-300'
              }`}
            >
              {portal === 'admin' ? <Crown className="w-4 h-4" /> : <Globe2 className="w-4 h-4" />}
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-sm font-bold text-white">
                {portal === 'admin' ? 'Admin & Founder Portal' : 'Member Account Portal'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {portal === 'admin'
                  ? 'Executive dashboard & moderation access'
                  : 'Sign in or join GIRMAIC WORLDLINK'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close authentication dialog"
            className="p-1.5 rounded-full text-slate-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Separate Portal Selector (User vs Admin/Founder) */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-2xl border border-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setPortal('user');
                setError(null);
                setInfo(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl transition ${
                portal === 'user'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>User Portal</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPortal('admin');
                setError(null);
                setInfo(null);
              }}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl transition ${
                portal === 'admin'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-amber-300'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Admin / Founder</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="p-3 rounded-xl bg-sky-950/40 border border-sky-500/40 text-sky-200 text-xs leading-relaxed">
              {info}
            </div>
          )}

          {portal === 'user' ? (
            <div className="space-y-4">
              {/* Sub-tabs inside User Portal: Sign In vs Sign Up */}
              <div className="grid grid-cols-2 gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800/80 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setUserTab('login');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition ${
                    userTab === 'login' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUserTab('register');
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg transition ${
                    userTab === 'register' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" /> Create Account
                </button>
              </div>

              {renderGoogleSection(
                userTab === 'register' ? 'Sign up with Google' : 'Continue with Google'
              )}

              {userTab === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Email / Gmail or Username
                    </label>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold transition flex items-center justify-center gap-2"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Sign In to User Account</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your name"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-sky-400"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        Username
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="your.handle"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Email / Google Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Password (min 8 characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        Primary Language
                      </label>
                      <select
                        value={primaryLanguage}
                        onChange={(e) => setPrimaryLanguage(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-sky-400"
                      >
                        {INITIAL_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.flag} {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                        City / Country (optional)
                      </label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Dire Dawa, Nairobi..."
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold transition flex items-center justify-center gap-2"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Create Free Account</span>
                  </button>
                  <p className="text-[11px] text-slate-400 text-center">
                    Upload your personal photo and customize languages right after signing up.
                  </p>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-amber-300 text-xs">
                  <ShieldCheck className="w-4 h-4" />
                  {needsFounderSetup
                    ? 'First-Run Founder Admin Setup'
                    : 'Authorized Founder & Admin Sign-In'}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {needsFounderSetup
                    ? 'Claim your Founder account by choosing a strong password (10+ characters). You can also set FOUNDER_ADMIN_PASSWORD in Secrets.'
                    : founderEnvConfigured
                    ? 'Restricted to the Founder and assigned Admin accounts. Additional admins can be created inside the Founder Dashboard.'
                    : 'Sign in with your Founder or assigned Admin email and password.'}
                </p>
              </div>

              {!needsFounderSetup && renderGoogleSection('Admin Sign In with Google')}

              <form onSubmit={handleAdminSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                    Founder / Admin Email
                  </label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@example.com"
                    className="w-full bg-slate-950 border border-amber-500/30 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                    {needsFounderSetup ? 'Create Founder Password (min 10 chars)' : 'Admin / Founder Password'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={needsFounderSetup ? 10 : 1}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="w-full bg-slate-950 border border-amber-500/30 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                {needsFounderSetup && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Confirm Founder Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={10}
                      value={adminConfirmPassword}
                      onChange={(e) => setAdminConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full bg-slate-950 border border-amber-500/30 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-bold transition flex items-center justify-center gap-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{needsFounderSetup ? 'Claim Founder Access' : 'Sign In to Admin Dashboard'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
