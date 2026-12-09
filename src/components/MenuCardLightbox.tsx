import { useEffect, useState } from 'react';
import { Download, X, ZoomIn, ZoomOut } from 'lucide-react';
import { OFFICIAL_MENU_IMAGE_URL } from '../data/defaultSadhana.ts';

interface MenuCardLightboxProps {
  open: boolean;
  onClose: () => void;
}

export function MenuCardLightbox({ open, onClose }: MenuCardLightboxProps) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!open) {
      setZoomed(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-ink/85 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Sadhana Foods official printed menu card"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="px-4 sm:px-6 h-14 flex items-center justify-between gap-4 text-white border-b border-white/10 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-sm font-medium truncate">
          Sadhana Foods — Official Printed Menu
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors whitespace-nowrap"
          >
            {zoomed ? (
              <>
                <ZoomOut className="w-4 h-4" />
                <span>Fit</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-4 h-4" />
                <span>Zoom</span>
              </>
            )}
          </button>

          <a
            href={OFFICIAL_MENU_IMAGE_URL}
            download="Sadhana-Foods-Menu.png"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Download</span>
          </a>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu image"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Scrollable Image Stage */}
      <div
        className="flex-1 overflow-auto p-4 sm:p-8 flex items-start justify-center"
        onClick={onClose}
      >
        <img
          src={OFFICIAL_MENU_IMAGE_URL}
          alt="Sadhana Foods official printed menu card showing Biryani, Tandoori, Starters, Breads, Curries, and Rice & Noodles with INR prices"
          referrerPolicy="no-referrer"
          onClick={(e) => {
            e.stopPropagation();
            setZoomed((z) => !z);
          }}
          className={`rounded-lg shadow-2xl transition-transform duration-200 select-none ${
            zoomed
              ? 'w-full max-w-4xl h-auto cursor-zoom-out'
              : 'max-h-[calc(100vh-6rem)] w-auto max-w-full object-contain cursor-zoom-in'
          }`}
        />
      </div>
    </div>
  );
}
