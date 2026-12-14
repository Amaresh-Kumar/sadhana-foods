import { useEffect, useState } from 'react';
import { Eye, EyeOff, UserCheck, X } from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/defaultSadhana.ts';
import {
  loginCustomerAccount,
  registerCustomerAccount,
} from '../lib/sadhanaApi.ts';
import {
  validateRealFullName,
  validateRealMobileNumber,
} from '../lib/validation.ts';
import type { AuthUser } from '../types/sadhana.ts';

interface CustomerAuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  contextMessage?: string | null;
  prefillName?: string;
  prefillPhone?: string;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function CustomerAuthModal({
  open,
  initialMode = 'login',
  contextMessage = null,
  prefillName = '',
  prefillPhone = '',
  onClose,
  onAuthenticated,
}: CustomerAuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    if (prefillName.trim()) {
      setName(prefillName.trim());
    }
    if (prefillPhone.trim()) {
      setPhone(prefillPhone.trim());
      setIdentifier(prefillPhone.trim());
    }
    setError(null);
    setPassword('');
    setShowPassword(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, initialMode, prefillName, prefillPhone, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      const trimmedId = identifier.trim();
      if (!trimmedId || !password) {
        setError('Enter your real 10-digit mobile number or email and password.');
        return;
      }
      if (!trimmedId.includes('@')) {
        const phoneCheck = validateRealMobileNumber(trimmedId);
        if (!phoneCheck.valid) {
          setError(phoneCheck.error ?? 'Enter a valid 10-digit mobile number.');
          return;
        }
      }
      setSubmitting(true);
      try {
        const res = await loginCustomerAccount({
          identifier: trimmedId,
          password,
        });
        setPassword('');
        onAuthenticated(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to sign in.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const nameCheck = validateRealFullName(name);
    if (!nameCheck.valid) {
      setError(nameCheck.error ?? 'Enter your real full name.');
      return;
    }
    const phoneCheck = validateRealMobileNumber(phone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error ?? 'Enter a valid 10-digit mobile number.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerCustomerAccount({
        name: nameCheck.cleaned,
        phone: phoneCheck.digits,
        email: email.trim() || undefined,
        password,
      });
      setPassword('');
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-auth-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-surface border border-hairline shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-hairline flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_LOGO_URL}
              alt="Sadhana Foods logo"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg bg-white border border-hairline object-contain p-0.5 shrink-0"
            />
            <div>
              <h2
                id="customer-auth-title"
                className="font-display text-xl font-semibold text-ink leading-tight"
              >
                {mode === 'login' ? 'Customer sign in' : 'Create customer account'}
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Place orders &amp; track your kitchen status
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-secondary hover:bg-surface-muted hover:text-ink transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {contextMessage && (
            <p className="mb-4 p-3 rounded-lg bg-surface-muted border border-hairline text-xs text-ink-secondary leading-relaxed">
              {contextMessage}
            </p>
          )}

          {/* Customer Mode Toggle */}
          <div
            role="tablist"
            aria-label="Customer authentication options"
            className="grid grid-cols-2 gap-1.5 p-1 bg-surface-muted rounded-lg mb-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 min-h-[38px] rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                mode === 'login'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 min-h-[38px] rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              New customer
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'login' ? (
              <div>
                <label
                  htmlFor="cust-login-id"
                  className="block text-xs font-semibold text-ink mb-1.5"
                >
                  Mobile number or email
                </label>
                <input
                  id="cust-login-id"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="10-digit mobile number or email"
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
                />
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="cust-reg-name"
                    className="block text-xs font-semibold text-ink mb-1.5"
                  >
                    Full name <span className="text-crimson">*</span>
                  </label>
                  <input
                    id="cust-reg-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    required
                    maxLength={80}
                    className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="cust-reg-phone"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      Mobile number <span className="text-crimson">*</span>
                    </label>
                    <input
                      id="cust-reg-phone"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 98450 12345"
                      required
                      className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cust-reg-email"
                      className="block text-xs font-semibold text-ink mb-1.5"
                    >
                      Email <span className="font-normal text-ink-muted">(optional)</span>
                    </label>
                    <input
                      id="cust-reg-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="cust-password"
                className="block text-xs font-semibold text-ink mb-1.5"
              >
                Password <span className="text-crimson">*</span>
              </label>
              <div className="relative">
                <input
                  id="cust-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'Enter password' : 'At least 8 characters'}
                  required
                  minLength={mode === 'login' ? 1 : 8}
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
              <UserCheck className="w-4 h-4" />
              <span>
                {submitting
                  ? mode === 'login'
                    ? 'Signing in…'
                    : 'Creating account…'
                  : mode === 'login'
                    ? 'Sign in'
                    : 'Create customer account'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
