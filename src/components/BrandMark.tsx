import { useState } from 'react';
import { APP_ASSETS } from '../data/assets';
import { APP_IDENTITY } from '../data/navigation';

interface BrandMarkProps {
  compact?: boolean;
  showSlogan?: boolean;
  emblemSize?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 w-9 rounded-xl',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-16 w-16 rounded-2xl',
};

export function BrandMark({
  compact = false,
  showSlogan = false,
  emblemSize = 'md',
  inverted = false,
}: BrandMarkProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`relative shrink-0 overflow-hidden bg-navy-900 border border-gold-soft shadow-[0_8px_22px_-10px_rgba(176,135,41,0.45)] ${SIZE_CLASSES[emblemSize]}`}
      >
        {!imageFailed ? (
          <img
            src={APP_ASSETS.brandEmblem3d}
            alt="شعار فاتورتك بإيدك"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover scale-105"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-navy-800 via-royal-700 to-navy-950">
            <svg viewBox="0 0 32 32" className="h-3/5 w-3/5 text-gold-300" fill="none" aria-hidden="true">
              <path d="M16 3L27 9.5V22.5L16 29L5 22.5V9.5L16 3Z" stroke="currentColor" strokeWidth="2" />
              <path d="M16 8L22 14L16 20L10 14L16 8Z" fill="currentColor" fillOpacity="0.85" />
            </svg>
          </div>
        )}
      </div>

      {!compact && (
        <div className="min-w-0 flex flex-col">
          <span
            className={`font-display text-base font-bold leading-tight whitespace-nowrap truncate ${
              inverted ? 'text-silver-100' : 'text-heading'
            }`}
          >
            {APP_IDENTITY.name}
          </span>
          {showSlogan && (
            <span
              className={`text-[11px] whitespace-nowrap truncate mt-0.5 ${
                inverted ? 'text-silver-300' : 'text-subtle'
              }`}
            >
              {APP_IDENTITY.slogan}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
