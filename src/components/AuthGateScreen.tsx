import { Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { APP_ASSETS } from '../data/assets';
import { APP_IDENTITY } from '../data/navigation';
import type { ThemeMode } from '../types/erp';

interface AuthGateScreenProps {
  theme: ThemeMode;
  onToggleTheme: (theme: ThemeMode) => void;
  onSignInGoogle: () => void;
  onSignInGoogleRedirect: () => void;
  isSigningIn: boolean;
  notice?: string | null;
}

export function AuthGateScreen({
  theme,
  onToggleTheme,
  onSignInGoogle,
  onSignInGoogleRedirect,
  isSigningIn,
  notice,
}: AuthGateScreenProps) {
  return (
    <div className="min-h-[100svh] flex flex-col justify-between p-4 sm:p-6 relative overflow-hidden">
      {/* Ambient Stage */}
      <div className="ambient-stage" aria-hidden="true">
        <div className="ambient-orb ambient-orb-royal" />
        <div className="ambient-orb ambient-orb-gold" />
      </div>

      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <img
            src={APP_ASSETS.brandEmblem3d}
            alt={`شعار ${APP_IDENTITY.name}`}
            className="h-10 w-10 rounded-xl object-cover border border-gold-soft shadow-md"
          />
          <div>
            <div className="text-sm sm:text-base font-bold text-heading leading-tight">{APP_IDENTITY.name}</div>
            <div className="text-[11px] text-accent">{APP_IDENTITY.slogan}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggleTheme(theme === 'dark' ? 'light' : 'dark')}
          className="flex h-10 w-10 items-center justify-center rounded-xl border hairline-divider bg-shell text-accent cursor-pointer hover:border-gold-soft"
          aria-label={theme === 'dark' ? 'التبديل إلى الوضع الأبيض الفاتح' : 'التبديل إلى الوضع الداكن الملكي'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>

      {/* Centered Clean Google Sign-In Card */}
      <div className="relative z-10 max-w-md w-full mx-auto my-4 surface-royal rounded-3xl p-6 sm:p-8 space-y-5 anim-modal-in">
        <div className="text-center space-y-2.5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-gold-soft bg-surface-subtle">
            <Lock className="h-6 w-6 text-accent" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-heading">تسجيل الدخول الإلزامي بحسابك</h1>
          <p className="text-xs sm:text-sm text-body leading-relaxed">
            سجّل الدخول بحساب Google الخاص بك للوصول إلى فواتيرك ودفاتر حساباتك. بيانات كل مستخدم محفوظة ومعزولة تماماً في حسابه فقط.
          </p>
        </div>

        <div className="space-y-2.5 rounded-2xl border hairline-divider bg-surface-subtle p-4 text-xs text-body">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
            <span>عزل كامل لبيانات شركتك وقيودك المحاسبية والمخزنية في حسابك فقط.</span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
            <span>نسخ احتياطي واستعادة عبر Google Drive بإذنك الصريح فقط.</span>
          </div>
        </div>

        {notice && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-heading"
          >
            {notice}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onSignInGoogle}
            disabled={isSigningIn}
            className="w-full min-h-[50px] rounded-2xl border hairline-divider bg-white text-[#1f1f1f] hover:bg-slate-50 font-semibold text-sm flex items-center justify-center gap-3 shadow-sm cursor-pointer disabled:opacity-60 transition-colors"
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{isSigningIn ? 'جارٍ الاتصال بـ Google...' : 'تسجيل الدخول باستخدام Google'}</span>
          </button>

          <button
            type="button"
            onClick={onSignInGoogleRedirect}
            disabled={isSigningIn}
            className="w-full min-h-[38px] rounded-xl text-xs font-medium text-subtle hover:text-accent cursor-pointer disabled:opacity-60"
          >
            المحاولة عبر إعادة التوجيه (في حال حُظرت النافذة المنبثقة)
          </button>
        </div>

        <p className="text-center text-[11px] text-subtle">
          لا توجد كلمات مرور وهمية ولا يُسمح بتجاوز هذه البوابة دون حساب Google فعلي موثّق.
        </p>
      </div>

      <div className="relative z-10 text-center text-[11px] text-subtle pb-1">
        © {new Date().getFullYear()} {APP_IDENTITY.name} — {APP_IDENTITY.slogan}
      </div>
    </div>
  );
}
