import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu' | 'footer';
  onAfterTrigger?: () => void;
}

export function PWAInstallButton({
  variant = 'header',
  onAfterTrigger,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isMobileBrowser, isNativeApp, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || isNativeApp) {
    return null;
  }

  // Only show in header when browser directly supports one-tap install or on iOS;
  // in mobile menu & footer also offer clear Add-to-Home-Screen guidance on mobile browsers.
  if (variant === 'header' && !isInstallable && !isIOS) {
    return null;
  }
  if (variant !== 'header' && !isInstallable && !isIOS && !isMobileBrowser) {
    return null;
  }

  const handleClick = async () => {
    onAfterTrigger?.();
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClasses =
    variant === 'menu'
      ? 'w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-ink hover:bg-surface-muted transition-colors inline-flex items-center gap-2'
      : variant === 'footer'
        ? 'inline-flex items-center gap-1.5 text-sm font-medium text-crimson hover:underline whitespace-nowrap'
        : 'hidden sm:inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-hairline-strong bg-surface text-xs font-semibold text-ink hover:border-crimson hover:text-crimson transition-colors whitespace-nowrap';

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={buttonClasses}>
        {variant === 'menu' ? (
          <Smartphone className="w-4 h-4 text-crimson shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{isIOS ? 'Install on iOS' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px] no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-surface border border-hairline p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="pwa-install-guide-title"
                  className="font-display text-lg font-semibold text-ink"
                >
                  {isIOS ? 'Install on iPhone / iPad' : 'Install Sadhana Foods App'}
                </h3>
                <p className="text-xs text-ink-muted mt-0.5">
                  Add to your phone home screen for one-tap access
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-ink-secondary list-decimal list-inside">
                <li>
                  Tap the <span className="font-semibold text-ink">Share</span> icon
                  in Safari.
                </li>
                <li>
                  Scroll down and tap{' '}
                  <span className="font-semibold text-ink">Add to Home Screen</span>.
                </li>
                <li>
                  Tap <span className="font-semibold text-ink">Add</span> to open as a
                  full-screen app.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-sm text-ink-secondary list-decimal list-inside">
                <li>Open your browser menu (three dots at the top right).</li>
                <li>
                  Tap <span className="font-semibold text-ink">Install app</span> or{' '}
                  <span className="font-semibold text-ink">Add to Home screen</span>.
                </li>
                <li>
                  Launch <span className="font-semibold text-ink">Sadhana Food</span>{' '}
                  directly from your home screen.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full py-2.5 rounded-lg bg-crimson text-white text-sm font-semibold hover:bg-crimson-hover transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 no-print flex items-center gap-2 rounded-lg bg-ink px-3.5 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-gold shrink-0" />
      <span>Offline — showing saved Sadhana Foods menu</span>
    </div>
  );
}
