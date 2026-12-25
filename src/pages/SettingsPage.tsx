import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Code2,
  LogOut,
  Moon,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { APP_IDENTITY, NAV_ITEMS } from '../data/navigation';
import { BUSINESS_ACTIVITIES, CURRENCIES, PLATFORM_TARGETS } from '../data/reference';
import {
  isClickSoundEnabled,
  playClickSound,
  setClickSoundEnabled,
} from '../lib/clickSound';
import { restoreWorkspaceFromBackup, updateCompanyProfile } from '../services/erpStore';
import type {
  BusinessActivityId,
  ErpWorkspaceData,
  LayoutDensity,
  MotionLevel,
  NumeralStyle,
  PageId,
  ThemeMode,
  WorkspacePreferences,
} from '../types/erp';
import type { User } from 'firebase/auth';
import { GoogleDriveBackupPanel } from '../components/GoogleDriveBackupPanel';

interface SettingsPageProps {
  user: User;
  workspace: ErpWorkspaceData;
  preferences: WorkspacePreferences;
  onUpdatePreferences: (patch: Partial<WorkspacePreferences>) => void;
  onNavigate: (page: PageId) => void;
  onRefresh: () => Promise<void>;
  onSignOut: () => void;
}

type SettingsTab = 'workspace' | 'backup' | 'guide' | 'platforms' | 'developer';

const GUIDE_SECTIONS = [
  {
    title: '1. مركز «الفواتير والمحاسبة المتكاملة»',
    body: 'يجمع المركز داخل قسم الفواتير كل ما تحتاجه الشركة في مكان واحد: الفواتير (مبيعات ومشتريات)، عروض الأسعار، أوامر البيع والشراء، الإشعارات الدائنة والمدينة، المستندات الإدارية، قوالب الطباعة وتصدير PDF وExcel والصور، إلى جانب مدونة الحسابات الكاملة (دليل الحسابات، القيود اليومية والعكسية، سندات القبض والصرف، الأرصدة، كشوف الحساب، الأرباح والخسائر، الميزانية العمومية، والإقفال الختامي).',
  },
  {
    title: '2. الترابط المحاسبي والمخزني ومنع التكرار',
    body: 'عند إصدار فاتورة بيع أو شراء أو سند قبض أو صرف، يتم تنفيذ المعاملة في قاعدة بيانات واحدة مترابطة تُحدّث القيود المزدوجة وأرصدة الحسابات ورصيد العميل أو المورد وكميات المخزون معاً. كما يحمل كل مستند وقيد معرف حماية فريد يمنع تسجيله مرتين عند النقر المتكرر أو إعادة المحاولة. ولا تُحذف القيود المرحلة نهائياً بل تُعالج بقيود عكسية موثّقة.',
  },
  {
    title: '3. الحساب الإلزامي وعزل بيانات الشركة',
    body: 'التطبيق محمي ببوابة تسجيل دخول إلزامية عبر حساب Google عند كل فتح دون جلسة صالحة، مع قواعد أمان تمنع أي مستخدم من قراءة أو تعديل بيانات شركة لا يملكها.',
  },
  {
    title: '4. النسخ الاحتياطي عبر Google Drive',
    body: 'يمكنك من تبويب «نسخ Google Drive» حفظ نسخة احتياطية مستقلة من بيانات شركتك واستعراض النسخ واستعادتها عند الحاجة بعد تأكيد صريح منك. تبقى قاعدة البيانات الموحّدة هي المرجع الأساسي للعمل اليومي.',
  },
  {
    title: '5. المظهر الداكن والأبيض وأصوات النقرات',
    body: 'يمكنك التبديل في أي وقت بين الوضع الداكن الملكي والوضع الأبيض الفاتح من أعلى الشاشة أو من الإعدادات، كما يمكنك تفعيل أو كتم أصوات النقرات الهادئة عند الضغط على الأزرار والتنقل داخل التطبيق.',
  },
  {
    title: '6. التصدير عبر GitHub Actions للّابتوب والهاتف والويب',
    body: 'يضم المستودع سير عمل تلقائي داخل مجلد .github/workflows يتيح لك بمجرد مزامنة المشروع مع GitHub وفتح تبويب Actions فحص الكود وبناء ثلاث حزم جاهزة للتنزيل: نسخة الويب، وحزمة اللابتوب القابلة للنقل عبر كابل أو ذاكرة Type-C، وحزمة تطبيق Android (APK).',
  },
];

export function SettingsPage({
  user,
  workspace,
  preferences,
  onUpdatePreferences,
  onNavigate,
  onRefresh,
  onSignOut,
}: SettingsPageProps) {
  const company = workspace.company!;
  const [activeTab, setActiveTab] = useState<SettingsTab>('workspace');
  const [companyInput, setCompanyInput] = useState(company.name);
  const [branchInput, setBranchInput] = useState(company.branchName);
  const [taxRateInput, setTaxRateInput] = useState(String(company.taxRate));
  const [taxIdInput, setTaxIdInput] = useState(company.taxId || '');
  const [prefixInput, setPrefixInput] = useState(company.invoicePrefix);
  const [clickSoundOn, setClickSoundOn] = useState(() => isClickSoundEnabled());
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSaveCompany = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!companyInput.trim() || !branchInput.trim()) return;
    setBusy(true);
    setSaveNotice(null);
    try {
      await updateCompanyProfile(company.id, {
        name: companyInput.trim(),
        branchName: branchInput.trim(),
        taxRate: Math.max(0, Math.min(100, Number(taxRateInput) || 0)),
        taxId: taxIdInput.trim(),
        invoicePrefix: prefixInput.trim().toUpperCase() || 'INV',
      });
      onUpdatePreferences({
        companyName: companyInput.trim(),
        branchName: branchInput.trim(),
      });
      await onRefresh();
      setSaveNotice('تم حفظ بيانات الشركة في قاعدة البيانات الموحّدة بنجاح.');
    } finally {
      setBusy(false);
    }
  };

  const handleCompanySelectChange = async (
    patch: Partial<{ activity: BusinessActivityId; currencyCode: string }>,
    message: string,
  ) => {
    setBusy(true);
    try {
      await updateCompanyProfile(company.id, patch);
      onUpdatePreferences(patch);
      await onRefresh();
      setSaveNotice(message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleClickSound = () => {
    const next = !clickSoundOn;
    setClickSoundOn(next);
    setClickSoundEnabled(next);
    if (next) {
      playClickSound('confirm', true);
    }
  };

  return (
    <div className="space-y-6 anim-page-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-heading">الإعدادات والنسخ الاحتياطي</h1>
          <p className="mt-1 text-xs sm:text-sm text-subtle">
            المظهر الداكن أو الأبيض، بيانات الشركة الضريبية، النسخ عبر Google Drive، والدليل الكامل للنظام.
          </p>
        </div>

        <div className="segment-track flex items-center gap-1 rounded-xl p-1 overflow-x-auto">
          {(
            [
              { id: 'workspace', label: 'المظهر والشركة' },
              { id: 'backup', label: 'نسخ Google Drive' },
              { id: 'guide', label: 'شرح التطبيق' },
              { id: 'platforms', label: 'المنصات وGitHub' },
              { id: 'developer', label: 'المطور' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id ? 'segment-active' : 'segment-idle'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {saveNotice && (
        <div role="status" className="surface-royal flex items-center gap-2 rounded-xl border border-emerald-500/40 px-4 py-3 text-xs font-semibold text-heading">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
          <span>{saveNotice}</span>
        </div>
      )}

      {activeTab === 'workspace' && (
        <div className="space-y-6">
          {/* Theme Mode Picker */}
          <section className="surface-royal rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-heading">مظهر البرنامج (داكن أو أبيض)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {([
                {
                  id: 'dark' as ThemeMode,
                  title: 'الوضع الداكن الملكي',
                  desc: 'خلفية كحلية عميقة بتفاصيل ذهبية وفضية فاخرة.',
                  icon: Moon,
                },
                {
                  id: 'light' as ThemeMode,
                  title: 'الوضع الأبيض الفاتح',
                  desc: 'واجهة بيضاء ناصعة وعالية الوضوح بلمسات ملكية.',
                  icon: Sun,
                },
              ]).map((opt) => {
                const active = preferences.theme === opt.id;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onUpdatePreferences({ theme: opt.id });
                      setSaveNotice(opt.id === 'dark' ? 'تم تفعيل الوضع الداكن الملكي.' : 'تم تفعيل الوضع الأبيض الفاتح.');
                    }}
                    className={`rounded-2xl p-4 text-right border cursor-pointer transition-all ${
                      active ? 'border-gold-soft bg-surface-subtle' : 'hairline-divider hover:border-gold-soft'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-bold text-heading">
                        <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                        {opt.title}
                      </span>
                      {active && <span className="text-[11px] font-semibold text-accent">مفعّل</span>}
                    </div>
                    <p className="mt-1.5 text-xs text-subtle">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Live Company Profile Form */}
          <form onSubmit={(e) => void handleSaveCompany(e)} className="surface-royal rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-heading">بيانات الشركة والفوترة</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label htmlFor="s-cname" className="text-xs text-body">اسم الشركة</label>
                <input id="s-cname" required maxLength={100} value={companyInput} onChange={(e) => setCompanyInput(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3.5 text-sm" />
              </div>
              <div className="space-y-1">
                <label htmlFor="s-branch" className="text-xs text-body">الفرع الرئيسي</label>
                <input id="s-branch" required maxLength={80} value={branchInput} onChange={(e) => setBranchInput(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3.5 text-sm" />
              </div>
              <div className="space-y-1">
                <label htmlFor="s-taxid" className="text-xs text-body">الرقم الضريبي</label>
                <input id="s-taxid" dir="ltr" maxLength={40} value={taxIdInput} onChange={(e) => setTaxIdInput(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3.5 text-right font-mono text-sm" />
              </div>
              <div className="space-y-1">
                <label htmlFor="s-taxrate" className="text-xs text-body">الضريبة الافتراضية (%)</label>
                <input id="s-taxrate" dir="ltr" type="number" min="0" max="100" step="0.5" value={taxRateInput} onChange={(e) => setTaxRateInput(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3.5 text-right font-mono text-sm" />
              </div>
              <div className="space-y-1">
                <label htmlFor="s-prefix" className="text-xs text-body">بادئة الفواتير</label>
                <input id="s-prefix" dir="ltr" maxLength={12} value={prefixInput} onChange={(e) => setPrefixInput(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3.5 text-right font-mono text-sm" />
              </div>
              <div className="flex items-end">
                <button type="submit" disabled={busy} className="surface-gold-cta min-h-[42px] w-full rounded-xl px-5 text-xs sm:text-sm cursor-pointer disabled:opacity-50">
                  {busy ? 'جارٍ الحفظ...' : 'حفظ بيانات الشركة'}
                </button>
              </div>
            </div>
          </form>

          {/* Preferences */}
          <section className="surface-royal rounded-2xl p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="s-act" className="text-xs text-body">نوع النشاط</label>
                <select
                  id="s-act"
                  value={company.activity}
                  onChange={(e) =>
                    void handleCompanySelectChange(
                      { activity: e.target.value as BusinessActivityId },
                      'تم تحديث نشاط الشركة.',
                    )
                  }
                  className="select-rtl min-h-[42px] w-full rounded-xl text-sm"
                >
                  {BUSINESS_ACTIVITIES.map((a) => (
                    <option key={a.id} value={a.id}>{a.title}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="s-cur" className="text-xs text-body">العملة الأساسية</label>
                <select
                  id="s-cur"
                  value={company.currencyCode}
                  onChange={(e) =>
                    void handleCompanySelectChange(
                      { currencyCode: e.target.value },
                      'تم تحديث العملة الأساسية.',
                    )
                  }
                  className="select-rtl min-h-[42px] w-full rounded-xl text-sm"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.name} ({c.symbol})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t hairline-divider pt-4">
              <div className="space-y-1.5">
                <p className="text-xs text-body">نمط الأرقام</p>
                <div className="segment-track grid grid-cols-2 gap-1 rounded-xl p-1">
                  {([['western', '123'], ['eastern', '١٢٣']] as Array<[NumeralStyle, string]>).map(([id, label]) => (
                    <button key={id} type="button" onClick={() => onUpdatePreferences({ numeralStyle: id })} className={`min-h-[36px] rounded-lg text-xs cursor-pointer ${preferences.numeralStyle === id ? 'segment-active' : 'segment-idle'}`}>{label}</button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs text-body">مستوى الحركة</p>
                <div className="segment-track grid grid-cols-3 gap-1 rounded-xl p-1">
                  {([['rich', 'غنية'], ['balanced', 'متوازنة'], ['calm', 'هادئة']] as Array<[MotionLevel, string]>).map(([id, label]) => (
                    <button key={id} type="button" onClick={() => onUpdatePreferences({ motionLevel: id })} className={`min-h-[36px] rounded-lg text-xs cursor-pointer ${preferences.motionLevel === id ? 'segment-active' : 'segment-idle'}`}>{label}</button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs text-body">كثافة العرض</p>
                <div className="segment-track grid grid-cols-2 gap-1 rounded-xl p-1">
                  {([['comfortable', 'مريحة'], ['compact', 'متراصة']] as Array<[LayoutDensity, string]>).map(([id, label]) => (
                    <button key={id} type="button" onClick={() => onUpdatePreferences({ density: id })} className={`min-h-[36px] rounded-lg text-xs cursor-pointer ${preferences.density === id ? 'segment-active' : 'segment-idle'}`}>{label}</button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t hairline-divider pt-4">
              <button
                type="button"
                data-silent-click="true"
                onClick={handleToggleClickSound}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border hairline-divider bg-surface-subtle px-4 text-xs font-semibold text-heading cursor-pointer"
              >
                {clickSoundOn ? <Volume2 className="h-4 w-4 text-accent" aria-hidden="true" /> : <VolumeX className="h-4 w-4 text-subtle" aria-hidden="true" />}
                <span>{clickSoundOn ? 'أصوات النقرات مفعّلة (اضغط للكتم)' : 'أصوات النقرات مكتومة (اضغط للتفعيل)'}</span>
              </button>

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 text-xs font-semibold text-rose-500 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>تسجيل الخروج ({user.email})</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'backup' && (
        <GoogleDriveBackupPanel
          workspace={workspace}
          onRestoreWorkspace={async (snapshot) => {
            await restoreWorkspaceFromBackup({ user, companyId: company.id, snapshot });
            await onRefresh();
          }}
          onBackupUploaded={async (isoDate) => {
            await updateCompanyProfile(company.id, { lastBackupAt: isoDate });
            await onRefresh();
          }}
        />
      )}

      {activeTab === 'guide' && (
        <div className="space-y-5">
          <section className="surface-royal rounded-2xl divide-y hairline-divider">
            <div className="px-6 py-4 flex items-center gap-2.5">
              <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
              <h2 className="text-base font-bold text-heading">الدليل الكامل — {APP_IDENTITY.name}</h2>
            </div>
            {GUIDE_SECTIONS.map((s) => (
              <article key={s.title} className="px-6 py-4 space-y-1.5">
                <h3 className="text-sm font-bold text-heading">{s.title}</h3>
                <p className="text-xs sm:text-sm leading-relaxed text-body">{s.body}</p>
              </article>
            ))}
          </section>
          <section className="surface-royal rounded-2xl divide-y hairline-divider">
            {NAV_ITEMS.map((item) => (
              <button key={item.id} type="button" onClick={() => onNavigate(item.id)} className="flex w-full items-center justify-between gap-3 px-6 py-3 text-right hover:bg-surface-subtle cursor-pointer">
                <span className="text-xs sm:text-sm font-semibold text-heading">{item.label}</span>
                <span className="text-xs text-accent">فتح</span>
              </button>
            ))}
          </section>
        </div>
      )}

      {activeTab === 'platforms' && (
        <div className="space-y-5">
          <section className="surface-royal rounded-2xl divide-y hairline-divider">
            {PLATFORM_TARGETS.map((t) => (
              <div key={t.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-6 py-4 text-xs">
                <div>
                  <p className="font-bold text-heading text-sm">{t.name}</p>
                  <p className="text-body mt-0.5">{t.technology} · {t.output}</p>
                </div>
                <span className="text-accent font-medium">{t.id === 'android' ? 'جاهز عبر GitHub Actions' : t.status}</span>
              </div>
            ))}
          </section>
          <section className="surface-royal rounded-2xl p-6 space-y-2 text-xs sm:text-sm leading-relaxed text-body">
            <h3 className="font-bold text-heading">تصدير التطبيق عبر GitHub Actions (للّابتوب والهاتف والويب)</h3>
            <p>
              بعد مزامنة المشروع مع مستودع GitHub الخاص بك، افتح تبويب <strong>Actions</strong> ثم اختر سير العمل <strong>Build &amp; Export Fatoortak Bi Eidak</strong> واضغط <strong>Run workflow</strong> لتنزيل نسخة الويب، وحزمة اللابتوب الجاهزة للنقل عبر كابل أو ذاكرة <strong>Type-C</strong>، وحزمة <strong>Android APK</strong>.
            </p>
          </section>
        </div>
      )}

      {activeTab === 'developer' && (
        <section className="surface-royal rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gold-soft bg-surface-subtle">
              <Code2 className="h-6 w-6 text-accent" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-heading">المطور</h2>
              <p className="text-xs sm:text-sm text-subtle">
                صاحب الفكرة والمشرف على تطوير نظام «{APP_IDENTITY.name}»
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t hairline-divider pt-5">
            <div className="rounded-2xl border hairline-divider bg-surface-subtle p-4 space-y-1">
              <p className="text-[11px] font-medium text-subtle">الاسم</p>
              <p className="text-sm sm:text-base font-bold text-heading">محمد أهيب النقشبندي</p>
            </div>
            <div className="rounded-2xl border hairline-divider bg-surface-subtle p-4 space-y-1">
              <p className="text-[11px] font-medium text-subtle">العمر</p>
              <p className="text-sm sm:text-base font-bold text-heading">١٥ سنة</p>
            </div>
            <div className="rounded-2xl border hairline-divider bg-surface-subtle p-4 space-y-1">
              <p className="text-[11px] font-medium text-subtle">المجال</p>
              <p className="text-sm sm:text-base font-bold text-accent">
                هندسة <span dir="ltr" className="inline-block">IT</span>
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
