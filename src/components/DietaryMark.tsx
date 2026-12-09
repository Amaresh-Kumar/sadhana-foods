import type { DietaryType } from '../types/sadhana.ts';

interface DietaryMarkProps {
  type: DietaryType;
  showLabel?: boolean;
}

const STYLES: Record<DietaryType, { border: string; fill: string; text: string }> = {
  Veg: {
    border: 'border-forest',
    fill: 'bg-forest',
    text: 'text-forest',
  },
  Egg: {
    border: 'border-amber-status',
    fill: 'bg-amber-status',
    text: 'text-amber-status',
  },
  'Non-Veg': {
    border: 'border-crimson',
    fill: 'bg-crimson',
    text: 'text-crimson',
  },
};

export function DietaryMark({ type, showLabel = true }: DietaryMarkProps) {
  const s = STYLES[type];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        aria-hidden="true"
        className={`w-3 h-3 border ${s.border} rounded-[2px] flex items-center justify-center shrink-0`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${s.fill}`} />
      </span>
      {showLabel && <span className={`text-xs font-medium ${s.text}`}>{type}</span>}
    </span>
  );
}
