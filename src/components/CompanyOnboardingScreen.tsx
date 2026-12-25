import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { BUSINESS_ACTIVITIES, CURRENCIES } from '../data/reference';
import type { BusinessActivityId } from '../types/erp';
import { BrandMark } from './BrandMark';

interface CompanyOnboardingScreenProps {
  userEmail: string;
  defaultCompanyName: string;
  defaultBranchName: string;
  defaultActivity: BusinessActivityId;
  defaultCurrency: string;
  onSubmit: (data: {
    name: string;
    branchName: string;
    activity: BusinessActivityId;
    currencyCode: string;
    taxRate: number;
    invoicePrefix: string;
    fiscalYear: string;
    taxId: string;
  }) => Promise<void>;
  onSignOut: () => void;
}

export function CompanyOnboardingScreen({
  userEmail,
  defaultCompanyName,
  defaultBranchName,
  defaultActivity,
  defaultCurrency,
  onSubmit,
  onSignOut,
}: CompanyOnboardingScreenProps) {
  const [name, setName] = useState(defaultCompanyName);
  const [branchName, setBranchName] = useState(defaultBranchName);
  const [activity, setActivity] = useState<BusinessActivityId>(defaultActivity);
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);
  const [taxRate, setTaxRate] = useState('15');
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [fiscalYear, setFiscalYear] = useState(String(new Date().getFullYear()));
  const [taxId, setTaxId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !branchName.trim()) {
      setError('يرجى إدخال اسم الشركة والفرع الرئيسي.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        name: name.trim(),
        branchName: branchName.trim(),
        activity,
        currencyCode,
        taxRate: Math.max(0, Math.min(100, Number(taxRate) || 0)),
        invoicePrefix: invoicePrefix.trim().toUpperCase() || 'INV',
        fiscalYear: fiscalYear.trim() || String(new Date().getFullYear()),
        taxId: taxId.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء الشركة. يرجى المحاولة مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-[100svh] flex items-center justify-center p-4 sm:p-6 text-heading">
      <div className="ambient-stage" aria-hidden="true">
        <div className="ambient-orb ambient-orb-royal" />
        <div className="ambient-orb ambient-orb-gold" />
      </div>

      <form
        onSubmit={handleCreate}
        className="relative z-10 w-full max-w-2xl surface-royal rounded-3xl border-gold-soft p-6 sm:p-8 space-y-6 anim-modal-in"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b hairline-divider pb-4">
          <BrandMark showSlogan emblemSize="sm" />
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-semibold text-subtle hover:text-heading cursor-pointer"
          >
            تغيير الحساب ({userEmail})
          </button>
        </div>

        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-subtle border hairline-divider text-accent">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-heading">تأسيس الشركة الأولى في قاعدة البيانات</h1>
            <p className="mt-1 text-xs text-subtle">
              سيتم إنشاء دليل الحسابات القياسي كاملاً وربط مركز الفواتير والمحاسبة والمخزون تلقائياً بحسابك.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="onb-name" className="text-xs font-medium text-body">اسم الشركة أو المؤسسة</label>
            <input id="onb-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="field-control min-h-[44px] w-full rounded-xl px-3.5 text-sm" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="onb-branch" className="text-xs font-medium text-body">الفرع الرئيسي</label>
            <input id="onb-branch" required maxLength={80} value={branchName} onChange={(e) => setBranchName(e.target.value)} className="field-control min-h-[44px] w-full rounded-xl px-3.5 text-sm" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="onb-activity" className="text-xs font-medium text-body">نوع النشاط</label>
            <select id="onb-activity" value={activity} onChange={(e) => setActivity(e.target.value as BusinessActivityId)} className="select-rtl min-h-[44px] w-full rounded-xl text-sm">
              {BUSINESS_ACTIVITIES.map((a) => (
                <option key={a.id} value={a.id}>{a.title}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="onb-currency" className="text-xs font-medium text-body">العملة الأساسية</label>
            <select id="onb-currency" value={currencyCode} onChange={(e) => setCurrencyCode(e.target.value)} className="select-rtl min-h-[44px] w-full rounded-xl text-sm">
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>{c.name} ({c.symbol})</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="onb-tax" className="text-xs font-medium text-body">نسبة الضريبة الافتراضية (%)</label>
            <input id="onb-tax" dir="ltr" type="number" min="0" max="100" step="0.5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="field-control min-h-[44px] w-full rounded-xl px-3.5 text-right text-sm font-mono" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="onb-prefix" className="text-xs font-medium text-body">بادئة ترقيم الفواتير</label>
            <input id="onb-prefix" dir="ltr" maxLength={12} value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value)} className="field-control min-h-[44px] w-full rounded-xl px-3.5 text-right text-sm font-mono" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="onb-year" className="text-xs font-medium text-body">السنة المالية</label>
            <input id="onb-year" dir="ltr" maxLength={12} value={fiscalYear} onChange={(e) => setFiscalYear(e.target.value)} className="field-control min-h-[44px] w-full rounded-xl px-3.5 text-right text-sm font-mono" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="onb-taxid" className="text-xs font-medium text-body">الرقم الضريبي (اختياري)</label>
            <input id="onb-taxid" dir="ltr" maxLength={40} value={taxId} onChange={(e) => setTaxId(e.target.value)} className="field-control min-h-[44px] w-full rounded-xl px-3.5 text-right text-sm font-mono" />
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-heading">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="surface-gold-cta flex min-h-[48px] w-full items-center justify-center rounded-xl px-6 text-sm disabled:opacity-65 cursor-pointer"
        >
          {busy ? 'جارٍ تأسيس الشركة ودليل الحسابات...' : 'إنشاء الشركة والبدء بالعمل'}
        </button>
      </form>
    </div>
  );
}
