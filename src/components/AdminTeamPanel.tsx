import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff, RefreshCw, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  createKitchenAdmin,
  deleteKitchenAdmin,
  fetchAdminDirectory,
} from '../lib/sadhanaApi.ts';
import type { AdminDirectory } from '../types/sadhana.ts';

function formatShortDate(iso?: string): string {
  if (!iso) return 'Active';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Active';
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function AdminTeamPanel() {
  const [directory, setDirectory] = useState<AdminDirectory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [name, setName] = useState('Kitchen Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const kitchenAdminUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/kitchen-admin`
      : '/kitchen-admin';

  const handleCopyKitchenUrl = async () => {
    try {
      await navigator.clipboard.writeText(kitchenAdminUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchAdminDirectory();
      setDirectory(next);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load admin accounts.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const handleCreateKitchenAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim() || 'Kitchen Admin';
    if (!trimmedEmail) {
      setError('Enter an email address for the Kitchen Admin.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createKitchenAdmin({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });
      setDirectory(res.directory);
      setName('Kitchen Admin');
      setEmail('');
      setPassword('');
      setStatusMessage(`${res.kitchenAdmin.name} (${res.kitchenAdmin.email}) added.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not add Kitchen Admin.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveKitchenAdmin = async (id: string) => {
    setError(null);
    setStatusMessage(null);
    setRemovingId(id);
    try {
      const res = await deleteKitchenAdmin(id);
      setDirectory(res.directory);
      setConfirmRemoveId(null);
      setStatusMessage('Kitchen Admin removed and session revoked.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not remove Kitchen Admin.',
      );
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Active Admin Accounts */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-xl bg-surface border border-hairline p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-hairline">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Admin access directory
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Super Admin has full control over the app and admin accounts. Kitchen
                Admin manages orders, menu, recipes, inventory, culinary, sales,
                reviews, and store settings.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadDirectory()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-hairline-strong bg-canvas text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-lg bg-crimson-soft border border-crimson/25 text-xs font-medium text-crimson"
            >
              {error}
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="mt-4 p-3 rounded-lg bg-surface-muted border border-hairline text-xs font-medium text-forest"
            >
              {statusMessage}
            </div>
          )}

          {loading && !directory ? (
            <div className="mt-5 space-y-3">
              <div className="h-16 rounded-lg bg-surface-muted animate-pulse" />
              <div className="h-16 rounded-lg bg-surface-muted animate-pulse" />
            </div>
          ) : (
            <div className="mt-5 divide-y divide-hairline">
              {/* Super Admin Row */}
              {directory && (
                <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-crimson shrink-0" />
                      <span className="text-sm font-semibold text-ink">
                        {directory.superAdmin.name}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary font-mono">
                      {directory.superAdmin.email}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Super Admin · Full access &amp; admin management
                      {directory.superAdmin.managedByEnv
                        ? ' · Managed via server secrets'
                        : ''}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-ink-muted whitespace-nowrap shrink-0">
                    Primary owner
                  </span>
                </div>
              )}

              {/* Kitchen Admin Rows */}
              {directory && directory.kitchenAdmins.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm font-medium text-ink">
                    No Kitchen Admin added yet
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Use the form on the right to add a Kitchen Admin account so they can
                    sign in at /kitchen-admin and manage kitchen operations.
                  </p>
                </div>
              ) : (
                directory?.kitchenAdmins.map((ka) => (
                  <div
                    key={ka.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">{ka.name}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary font-mono">
                        {ka.email}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                        Kitchen Admin · App operations · Added {formatShortDate(ka.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {confirmRemoveId === ka.id ? (
                        <>
                          <button
                            type="button"
                            disabled={removingId === ka.id}
                            onClick={() => void handleRemoveKitchenAdmin(ka.id)}
                            className="px-3 min-h-[36px] rounded-lg bg-crimson text-white text-xs font-semibold hover:bg-crimson-hover disabled:opacity-60 transition-colors whitespace-nowrap"
                          >
                            {removingId === ka.id ? 'Removing…' : 'Confirm remove'}
                          </button>
                          <button
                            type="button"
                            disabled={removingId === ka.id}
                            onClick={() => setConfirmRemoveId(null)}
                            className="px-3 min-h-[36px] rounded-lg border border-hairline-strong text-xs font-medium text-ink hover:bg-surface-muted transition-colors whitespace-nowrap"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(ka.id)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-hairline-strong text-xs font-semibold text-ink-secondary hover:text-crimson hover:border-crimson/50 transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Add Kitchen Admin Form */}
      <div className="lg:col-span-5">
        <form
          onSubmit={handleCreateKitchenAdmin}
          className="rounded-xl bg-surface border border-hairline p-6 space-y-4"
        >
          <div className="pb-4 border-b border-hairline">
            <h2 className="font-display text-xl font-semibold text-ink">
              Add Kitchen Admin
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Grant a manager login for the{' '}
              <span className="font-mono text-ink">/kitchen-admin</span> portal to manage
              orders, menu, recipes, inventory, culinary prep, sales, and store settings.
            </p>
            <div className="mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-canvas border border-hairline">
              <span className="text-xs font-mono text-ink-secondary truncate">
                {kitchenAdminUrl}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyKitchenUrl()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap shrink-0"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-forest" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="kitchen-admin-name"
              className="block text-xs font-semibold text-ink mb-1.5"
            >
              Admin name
            </label>
            <input
              id="kitchen-admin-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink focus:border-crimson transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="kitchen-admin-email"
              className="block text-xs font-semibold text-ink mb-1.5"
            >
              Kitchen Admin email
            </label>
            <input
              id="kitchen-admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="kitchen@sadhanafoods.in"
              required
              autoComplete="off"
              className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline-strong text-sm text-ink placeholder:text-ink-muted focus:border-crimson transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="kitchen-admin-password"
              className="block text-xs font-semibold text-ink mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="kitchen-admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                minLength={8}
                required
                autoComplete="new-password"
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover disabled:opacity-60 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>{submitting ? 'Creating account…' : 'Add Kitchen Admin'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
