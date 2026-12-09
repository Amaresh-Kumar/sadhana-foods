interface DeliveryPlatformMarkProps {
  platform: 'ownly' | 'swiggy' | 'zomato';
  size?: 'sm' | 'md';
}

export function DeliveryPlatformMark({
  platform,
  size = 'sm',
}: DeliveryPlatformMarkProps) {
  const dim = size === 'md' ? 'w-9 h-9 rounded-lg text-sm' : 'w-5 h-5 rounded text-[11px]';

  if (platform === 'swiggy') {
    return (
      <span
        aria-hidden="true"
        className={`${dim} inline-flex items-center justify-center bg-[#FC8019] text-white font-bold leading-none shrink-0 select-none`}
      >
        <svg
          viewBox="0 0 24 24"
          className={size === 'md' ? 'w-5 h-5' : 'w-3.5 h-3.5'}
          fill="currentColor"
        >
          <path d="M12 2.2c-4.3 0-7.7 3.3-7.7 7.6 0 4.6 5.4 10 7.1 11.6.3.3.9.3 1.2 0 1.7-1.6 7.1-7 7.1-11.6 0-4.3-3.4-7.6-7.7-7.6Zm2.2 10.6c-.4 1.3-1.4 2.1-2.5 2.1-.6 0-1.1-.2-1.5-.5.8-.3 1.3-.9 1.5-1.6H9.3c-.6 0-1-.4-1-1 0-.1 0-.2.1-.4.4-1.3 1.5-2.1 2.7-2.1.6 0 1 .2 1.4.4-.7.3-1.2.8-1.4 1.4h2.2c.6 0 1 .5 1 1.1 0 .2 0 .4-.1.6Z" />
        </svg>
      </span>
    );
  }

  if (platform === 'zomato') {
    return (
      <span
        aria-hidden="true"
        className={`${dim} inline-flex items-center justify-center bg-[#E23744] text-white font-display font-bold italic leading-none shrink-0 select-none`}
      >
        z
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${dim} inline-flex items-center justify-center bg-gold text-ink font-display font-bold leading-none shrink-0 select-none`}
    >
      O
    </span>
  );
}
