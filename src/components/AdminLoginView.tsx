import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Globe, Lock, ShieldCheck } from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/defaultSadhana.ts';
import {
  getApiBaseUrl,
  isNativeMobileShell,
  loginAdminAccount,
  setMobileServerUrl,
  setupAdminAccount,
} from '../lib/sadhanaApi.ts';
import type { AuthUser } from '../types/sadhana.ts';

interface AdminLoginViewProps {
  adminConfigured: boolean;
  portalMode?: 'super' | 'kitchen';
  currentUser: AuthUser | null;
  onSwitchPortal?: (mode: 'super' | 'kitchen') => void;
  onAuthenticated: (user: AuthUser) => void;
  onBackToStorefront: () => void;
}

export function AdminLoginView({
  adminConfigured,
  portalMode = 'super',
  currentUser,
  onSwitchPortal,
  onAuthenticated,
  onBackToStorefront,
}: AdminLoginViewProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('Super Admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const showNativeServerConfig =
    isNativeMobileShell() && !(import.meta.env.VITE_API_URL || '').trim();
  const [serverUrlDraft, setServerUrlDraft] = useState(() => getApiBaseUrl());
  const [serverConfigOpen, setServerConfigOpen] = useState(() =>
    showNativeServerConfig && !getApiBaseUrl(),
  );
  const [serverSavedNote, setServerSavedNote] = useState<string | null>(null);

  const isSetup = !adminConfigured;
  const isKitchenPortal = portalMode === 'kitchen';

  const handleSaveServerUrl = () => {
    setError(null);
    setServerSavedNote(null);
    try {
      const saved = setMobileServerUrl(serverUrlDraft);
      setServerUrlDraft(saved || '');
      setServerSavedNote(
        saved ? `Connected to ${saved}` : 'Cleared custom backend URL.',
      );
      if (saved) setServerConfigOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid backend URL.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Enter your admin email address.');
      return;
    }

    if (isSetup) {
      if (password.length < 8) {
        setError('Admin password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await setupAdminAccount({
          email: email.trim(),
          name: name.trim() || 'Super Admin',
          password,
        });
        setPassword('');
        setConfirmPassword('');
        onAuthenticated(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not complete admin setup.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('Enter your admin password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginAdminAccount({
        email: email.trim(),
        password,
      });
      setPassword('');
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid admin credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-12 lg:py-20 bg-canvas min-h-[75vh] flex items-center">
      <div className="max-w-md w-full mx-auto px-4">
        <button
          type="button"
          onClick={onBackToStorefront}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-crimson transition-colors mb-5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sadhana Foods storefront</span>
        </button>

        <div className="rounded-xl bg-surface border border-hairline p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3.5 pb-5 border-b border-hairline">
            <img
              src={BRAND_LOGO_URL}
              alt="Sadhana Foods logo"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl bg-white border border-hairline object-contain p-0.5 shrink-0"
            />
            <div>
              <h1 className="font-display text-2xl font-semibold text-ink leading-tight">
                {isSetup
                  ? 'Set up Super Admin access'
                  : isKitchenPortal
                    ? 'Kitchen Admin sign in'
                    : 'Super Admin sign in'}
              </h1>
              <p className="text-xs text-ink-muted mt-0.5">
                {isSetup
                  ? 'First-run owner setup · Locks automatically after claiming'
                  : isKitchenPortal
                    ? 'Kitchen operations portal · /kitchen-admin'
                    : 'Owner & full system portal · /admin'}
              </p>
            </div>
          </div>

          {currentUser && currentUser.role === 'customer' && (
            <div className="mt-5 p-3 rounded-lg bg-surface-muted border border-hairline text-xs text-ink-secondary leading-relaxed">
              You are currently signed in as customer{' '}
              <span className="font-semibold text-ink">{currentUser.name}</span>. Enter{' '}
              {isKitchenPortal ? 'Kitchen Admin' : 'Super Admin or Kitchen Admin'}{' '}
              credentials below to open the dashboard.
            </div>
          )}

          {isSetup && (
            <div className="mt-5 p-3.5 rounded-lg bg-surface-muted border border-hairline text-xs text-ink-secondary leading-relaxed">
              No Super Admin password has been set yet. Choose the owner email and a
              strong password below to claim full control and manage Kitchen Admin access.
            </div>
          )}

          {!isSetup && onSwitchPortal && (
            <div
              role="tablist"
              aria-label="Admin portal selector"
              className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-muted border border-hairline"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isKitchenPortal}
                onClick={() => onSwitchPortal('kitchen')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  isKitchenPortal
                    ? 'bg-crimson text-white shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Kitchen Admin
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isKitchenPortal}
                onClick={() => onSwitchPortal('super')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  !isKitchenPortal
                    ? 'bg-crimson text-white shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                Super Admin
              </button>
            </div>
          )}

          {showNativeServerConfig && (
            <div className="mt-4 rounded-lg bg-surface-muted border border-hairline p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  <Globe className="w-3.5 h-3.5 text-crimson" />
                  <span>Backend server URL</span>
                </span>
                <button
                  type="button"
                  onClick={() => setServerConfigOpen((prev) => !prev)}
                  className="font-semibold text-crimson hover:underline"
                >
                  {serverConfigOpen ? 'Hide' : getApiBaseUrl() ? 'Change' : 'Configure'}
                </button>
              </div>
              {serverConfigOpen ? (
                <div className="mt-2.5 space-y-2">
                  <input
                    type="url"
                    value={serverUrlDraft}
                    onChange={(e) => setServerUrlDraft(e.target.value)}
                    placeholder="https://your-sadhana-backend.onrender.com"
                    className="w-full h-10 px-3 rounded-md bg-canvas border border-hairline-strong font-mono text-xs text-ink"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-ink-muted">
                      Saved locally on this phone
                    </span>
                    <button
                      type="button"
                      onClick={handleSaveServerUrl}
                      className="px-3 py-1.5 rounded-md bg-ink text-white text-xs font-semibold"
                    >
                      Save URL
                    </button>
                  </div>
                </div>
              ) : (
                <p className="mt-1 font-mono text-[11px] text-ink-muted truncate">
                  {getApiBaseUrl() || 'No server URL saved yet'}
                </p>
              )}
              {serverSavedNote && (
                <p className="mt-1.5 text-[11px] font-medium text-forest">
                  {serverSavedNote}
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold text-ink mb-1.5"
              >
                Admin email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="manager@sadhanafoods.in"
                required
                className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
              />
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-name"
                  className="block text-xs font-semibold text-ink mb-1.5"
                >
                  Manager display name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-ink mb-1.5"
              >
                {isSetup ? 'Create admin password' : 'Admin password'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSetup ? 'At least 8 characters' : 'Enter admin password'}
                  required
                  minLength={isSetup ? 8 : 1}
                  className="w-full h-11 pl-3.5 pr-11 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-ink-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isSetup && (
              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-xs font-semibold text-ink mb-1.5"
                >
                  Confirm admin password
                </label>
                <input
                  id="admin-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter admin password"
                  required
                  minLength={8}
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
                />
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-crimson-soft border border-crimson/25 text-xs font-medium text-crimson"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:opacity-60 transition-colors"
            >
              {isSetup ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>
                {submitting
                  ? isSetup
                    ? 'Securing admin portal…'
                    : 'Verifying…'
                  : isSetup
                    ? 'Claim Super Admin account'
                    : isKitchenPortal
                      ? 'Sign in to Kitchen Admin'
                      : 'Sign in to Admin Dashboard'}
              </span>
            </button>
          </form>

          {!isSetup && onSwitchPortal && (
            <div className="mt-5 pt-4 border-t border-hairline text-center text-xs text-ink-muted">
              {isKitchenPortal ? (
                <button
                  type="button"
                  onClick={() => onSwitchPortal('super')}
                  className="font-medium text-ink-secondary hover:text-crimson underline underline-offset-2 transition-colors"
                >
                  Super Admin owner? Sign in at /admin
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSwitchPortal('kitchen')}
                  className="font-medium text-ink-secondary hover:text-crimson underline underline-offset-2 transition-colors"
                >
                  Kitchen Admin? Open /kitchen-admin
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
