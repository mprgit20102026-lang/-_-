import type { User } from 'firebase/auth';
import { LogOut, ShieldCheck } from 'lucide-react';
import type { CompanyRecord, PageId } from '../types/erp';

interface AccountGatePageProps {
  user: User;
  company: CompanyRecord;
  onNavigate: (page: PageId) => void;
  onSignOut: () => void;
}

export function AccountGatePage({ user, company, onNavigate, onSignOut }: AccountGatePageProps) {
  return (
    <div className="space-y-6 anim-page-enter max-w-3xl">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-heading">الحساب الإلزامي والحماية</h1>
        <p className="mt-1 text-xs sm:text-sm text-subtle">
          تسجيل الدخول الإلزامي مفعّل حالياً بالكامل ويحمي جميع فواتير وحسابات شركتك.
        </p>
      </div>

      <section className="surface-royal rounded-2xl border-gold-soft p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b hairline-divider pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-500">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-heading">{user.displayName || 'مالك الحساب'}</p>
              <p className="text-xs text-subtle" dir="ltr">{user.email}</p>
            </div>
          </div>
          <span className="rounded-lg bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
            حساب موثّق ومحمى
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-surface-subtle p-4">
            <p className="text-subtle">الشركة المرتبطة</p>
            <p className="mt-1 font-bold text-heading">{company.name}</p>
          </div>
          <div className="rounded-xl bg-surface-subtle p-4">
            <p className="text-subtle">الفرع / السنة المالية</p>
            <p className="mt-1 font-bold text-heading">{company.branchName} · {company.fiscalYear}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="surface-gold-cta min-h-[42px] rounded-xl px-5 text-xs cursor-pointer"
          >
            إدارة النسخ الاحتياطي (Google Drive)
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 text-xs font-semibold text-rose-500 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </section>
    </div>
  );
}
