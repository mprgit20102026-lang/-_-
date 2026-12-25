import { LockKeyhole, Moon, ShieldCheck, Sun } from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { ThemeMode } from '../types/erp';

interface AuthGateScreenProps {
  theme: ThemeMode;
  onToggleTheme: (next: ThemeMode) => void;
  onSignIn: () => void;
  isSigningIn: boolean;
  notice?: string | null;
}

export function AuthGateScreen({
  theme,
  onToggleTheme,
  onSignIn,
  isSigningIn,
  notice,
}: AuthGateScreenProps) {
  const isDark = theme === 'dark';

  return (
    <div className="relative min-h-[100svh] flex items-center justify-center p-4 sm:p-6 text-heading">
      <div className="ambient-stage" aria-hidden="true">
        <div className="ambient-orb ambient-orb-royal" />
        <div className="ambient-orb ambient-orb-gold" />
      </div>

      <div className="relative z-10 w-full max-w-lg surface-royal rounded-3xl border-gold-soft p-6 sm:p-8 space-y-6 anim-modal-in">
        <div className="flex items-center justify-between gap-3">
          <BrandMark showSlogan emblemSize="md" />
          <button
            type="button"
            onClick={() => onToggleTheme(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'التبديل إلى الوضع الأبيض الفاتح' : 'التبديل إلى الوضع الداكن الملكي'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border hairline-divider bg-surface-subtle text-accent cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>

        <div className="space-y-2.5 border-t hairline-divider pt-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-subtle border border-gold-soft text-accent">
            <LockKeyhole className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-heading">
            تسجيل الدخول الإلزامي بحسابك
          </h1>
          <p className="text-xs sm:text-sm leading-relaxed text-body max-w-md mx-auto">
            لحماية فواتيرك ودفاتر حساباتك، يتطلب «فاتورتك بإيدك» تسجيل الدخول عبر حساب Google قبل الوصول إلى قاعدة البيانات الموحّدة ومركز الفواتير والمحاسبة المتكاملة.
          </p>
        </div>

        <div className="rounded-2xl border hairline-divider bg-surface-subtle p-4 space-y-2 text-xs text-body">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
            <span>عزل كامل لبيانات شركتك وقيودك المحاسبية والمخزنية في قاعدة بيانات محمية.</span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
            <span>إمكانية حفظ النسخ الاحتياطية واستعادتها عبر Google Drive بإذنك الصريح فقط.</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignIn}
          disabled={isSigningIn}
          className="gsi-material-button flex min-h-[50px] w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-900 shadow-sm transition-all hover:bg-slate-50 hover:shadow-md disabled:opacity-65 cursor-pointer"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 48 48"
            aria-hidden="true"
            className="shrink-0"
          >
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          <span>{isSigningIn ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول باستخدام Google'}</span>
        </button>

        {notice && (
          <p
            role="alert"
            className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-heading text-center"
          >
            {notice}
          </p>
        )}

        <p className="text-[11px] text-center text-subtle">
          لا توجد كلمات مرور وهمية ولا يُسمح بتجاوز هذه البوابة دون حساب فعلي موثّق.
        </p>
      </div>
    </div>
  );
}
