const STORAGE_KEY = 'fatoortak_click_sound_enabled_v1';

let sharedCtx: AudioContext | null = null;
let lastClickMs = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

export function isClickSoundEnabled(): boolean {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === null) return true;
    return val === '1';
  } catch {
    return true;
  }
}

export function setClickSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export type ClickSoundVariant = 'tap' | 'confirm' | 'soft';

/**
 * Synthesizes a subtle, refined tactile click sound purely via Web Audio API.
 * Safe offline (no audio files required) and never triggers autoplay warnings
 * because it is invoked strictly inside user gesture handlers.
 */
export function playClickSound(variant: ClickSoundVariant = 'tap', force = false): void {
  if (!force && !isClickSoundEnabled()) return;
  const nowMs = performance.now();
  if (!force && nowMs - lastClickMs < 35) return;
  lastClickMs = nowMs;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';
    if (variant === 'confirm') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.045);
      filter.frequency.setValueAtTime(2400, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    } else if (variant === 'soft') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.exponentialRampToValueAtTime(210, t + 0.032);
      filter.frequency.setValueAtTime(1800, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.065, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, t);
      osc.frequency.exponentialRampToValueAtTime(290, t + 0.028);
      filter.frequency.setValueAtTime(2200, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.085, t + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);
    }

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc.stop(t + 0.07);
  } catch {
    // Gracefully skip if audio device is unavailable
  }
}

const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [role="tab"], [role="menuitem"], select, summary, input[type="checkbox"], input[type="radio"]';

/**
 * Installs a single delegated pointerdown listener so every interactive control
 * across the entire application provides refined tactile click audio feedback.
 */
export function installGlobalClickSound(): () => void {
  if (typeof document === 'undefined') return () => {};

  const handlePointerDown = (event: PointerEvent) => {
    const target = event.target as Element | null;
    if (!target || typeof target.closest !== 'function') return;
    const interactive = target.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (!interactive) return;
    if ((interactive as HTMLButtonElement).disabled || interactive.getAttribute('aria-disabled') === 'true') {
      return;
    }
    if (interactive.dataset.silentClick === 'true') return;

    const variant: ClickSoundVariant = interactive.classList.contains('surface-gold-cta')
      ? 'confirm'
      : interactive.tagName === 'SELECT' || interactive.getAttribute('role') === 'tab'
        ? 'soft'
        : 'tap';

    playClickSound(variant);
  };

  document.addEventListener('pointerdown', handlePointerDown, { capture: true, passive: true });
  return () => {
    document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
  };
}
