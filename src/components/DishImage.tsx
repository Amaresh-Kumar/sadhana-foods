import { useState } from 'react';
import { Utensils } from 'lucide-react';
import { DISH_IMAGES, HERO_FEAST_IMAGE } from '../lib/dishImages.ts';
import type { DishImageKey } from '../types/sadhana.ts';

interface DishImageProps {
  imageKey?: DishImageKey;
  hero?: boolean;
  alt: string;
  className?: string;
  imgClassName?: string;
  interactiveZoom?: boolean;
}

export function DishImage({
  imageKey = 'biryani',
  hero = false,
  alt,
  className = '',
  imgClassName = '',
  interactiveZoom = false,
}: DishImageProps) {
  const [failed, setFailed] = useState(false);

  const config = hero
    ? {
        src: HERO_FEAST_IMAGE,
        positionClass: 'object-center',
      }
    : (DISH_IMAGES[imageKey] ?? DISH_IMAGES.biryani);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-surface-muted text-ink-muted select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-7 h-7 text-crimson/50 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium tracking-wide px-4 text-center">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-surface-muted ${className}`}>
      <img
        src={config.src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={hero ? 'eager' : 'lazy'}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${config.positionClass} ${
          interactiveZoom
            ? 'transition-transform duration-300 ease-out group-hover:scale-[1.03]'
            : ''
        } ${imgClassName}`}
      />
    </div>
  );
}
