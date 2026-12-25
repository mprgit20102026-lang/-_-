import { useEffect, useState } from 'react';
import { APP_ASSETS } from '../data/assets';
import { APP_IDENTITY } from '../data/navigation';

interface LuxurySplashIntroProps {
  onComplete: () => void;
  durationMs?: number;
}

const LOADING_MESSAGES = [
  'تهيئة مساحة العمل التنفيذية...',
  'تجهيز محرك الفواتير والمحاسبة المزدوجة...',
  'تفعيل طبقات الحماية والخصوصية...',
  'استكمال جاهزية «فاتورتك بإيدك»...',
];

export function LuxurySplashIntro({ onComplete, durationMs = 3000 }: LuxurySplashIntroProps) {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      if (elapsed >= durationMs) {
        setLeaving(true);
        window.setTimeout(onComplete, 260);
        return;
      }
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [durationMs, onComplete]);

  const handleSkip = () => {
    setLeaving(true);
    window.setTimeout(onComplete, 160);
  };

  const stepIndex = Math.min(
    LOADING_MESSAGES.length - 1,
    Math.floor((progress / 100) * LOADING_MESSAGES.length),
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#040914] text-silver-100 transition-opacity duration-300 ${
        leaving ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Layered volumetric royal lighting */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div
          className="absolute inset-0 opacity-45"
          style={{
            background:
              'radial-gradient(60% 50% at 50% 42%, rgba(29, 78, 216, 0.36) 0%, rgba(12, 26, 52, 0.25) 45%, rgba(4, 9, 20, 0.98) 100%)',
          }}
        />
        <div className="ambient-orb ambient-orb-royal opacity-75" />
        <div className="ambient-orb ambient-orb-gold opacity-65" />
      </div>

      {/* Skip control */}
      <div className="absolute top-5 inset-x-5 z-20 flex items-center justify-end">
        <button
          type="button"
          onClick={handleSkip}
          className="min-h-[40px] rounded-xl border border-silver-200/20 bg-navy-900/70 px-4 text-xs font-semibold text-silver-200 backdrop-blur-md hover:border-gold-400/50 hover:text-gold-300 cursor-pointer"
        >
          تخطي
        </button>
      </div>

      {/* Center ultra-high-detail layered 3D perspective emblem */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 perspective-stage">
        <div className="relative flex h-52 w-52 sm:h-64 sm:w-64 items-center justify-center">
          {/* Outer gyroscope gold ring */}
          <div
            className="absolute inset-0 rounded-full border border-gold-400/45 shadow-[0_0_50px_rgba(207,166,72,0.22)] anim-orbit"
            aria-hidden="true"
          />
          {/* Secondary tilted sapphire ring */}
          <div
            className="absolute inset-4 rounded-full border-2 border-royal-500/40 shadow-[0_0_40px_rgba(47,104,245,0.28)]"
            style={{
              transform: 'rotateX(68deg) rotateY(22deg)',
              animation: 'orbitalSpin 16s linear infinite reverse',
            }}
            aria-hidden="true"
          />
          {/* Inner precision halo */}
          <div
            className="absolute inset-9 rounded-full border border-silver-200/25"
            style={{
              background:
                'radial-gradient(circle, rgba(229,198,118,0.16) 0%, rgba(29,78,216,0.1) 52%, transparent 72%)',
            }}
            aria-hidden="true"
          />

          {/* Floating 3D Brand Crest */}
          <div className="anim-crest-float relative h-28 w-28 sm:h-32 sm:w-32 rounded-3xl overflow-hidden border-2 border-gold-400/60 shadow-[0_24px_60px_-10px_rgba(207,166,72,0.45),0_0_0_1px_rgba(255,255,255,0.18)]">
            <img
              src={APP_ASSETS.brandEmblem3d}
              alt={APP_IDENTITY.name}
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0.26) 0%, transparent 45%, rgba(5,11,24,0.22) 100%)',
              }}
              aria-hidden="true"
            />
          </div>
        </div>

        <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight text-gold-metallic">
          {APP_IDENTITY.name}
        </h1>
        <p className="mt-2 text-sm sm:text-base font-medium text-silver-200/90">
          {APP_IDENTITY.slogan}
        </p>

        {/* Sleek Metallic Progress Bar */}
        <div className="mt-8 w-64 sm:w-80 space-y-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10 border border-white/10">
            <div
              className="h-full rounded-full transition-[width] duration-100 ease-linear"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #2f68f5 0%, #e5c676 55%, #f3dfb0 100%)',
                boxShadow: '0 0 18px rgba(229,198,118,0.55)',
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-silver-300">
            <span className="truncate">{LOADING_MESSAGES[stepIndex]}</span>
            <span className="font-mono font-semibold text-gold-300 tabular-nums shrink-0">
              {Math.round(progress)}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
