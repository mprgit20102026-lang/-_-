import { useMemo, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { APP_ASSETS } from '../data/assets';
import { APP_IDENTITY } from '../data/navigation';
import { BUSINESS_ACTIVITIES, CURRENCIES } from '../data/reference';
import { computeIncomeStatement } from '../lib/erpEngine';
import type { ErpWorkspaceData, PageId, WorkspacePreferences } from '../types/erp';
import { MoneyText } from '../components/MoneyText';
import { PageIcon } from '../components/PageIcon';

interface DashboardPageProps {
  workspace: ErpWorkspaceData;
  preferences: WorkspacePreferences;
  onNavigate: (page: PageId) => void;
}

const CORE_DEPARTMENTS: Array<{ id: string; page: PageId; title: string; summary: string }> = [
  {
    id: 'dept-invoices',
    page: 'invoices',
    title: 'الفواتير والمحاسبة المتكاملة',
    summary: 'جميع الفواتير والمستندات ومدونة الحسابات والقيود والسندات وكشوف الحساب في مركز واحد.',
  },
  {
    id: 'dept-accounting',
    page: 'accounting',
    title: 'مدونة الحسابات والختاميات',
    summary: 'دليل الحسابات، القيود المزدوجة والعكسية، الصندوق والبنوك، والإقفال الختامي.',
  },
  {
    id: 'dept-inventory',
    page: 'inventory',
    title: 'المخزون والمنتجات',
    summary: 'الأصناف والتكلفة وكميات المستودعات المرتبطة تلقائياً بكل فاتورة بيع أو شراء.',
  },
  {
    id: 'dept-contacts',
    page: 'contacts',
    title: 'العملاء والموردون',
    summary: 'ملفات العملاء والموردين والأرصدة المستحقة لك وعليك وتصدير الكشوف.',
  },
  {
    id: 'dept-reports',
    page: 'reports',
    title: 'التقارير والتحليلات المالية',
    summary: 'الأرباح والخسائر، المركز المالي، التدفقات النقدية، وسجل التدقيق والتصدير.',
  },
  {
    id: 'dept-settings',
    page: 'settings',
    title: 'الإعدادات ونسخ Google Drive',
    summary: 'المظهر الداكن أو الأبيض، دليل الاستخدام، النسخ الاحتياطي، وخيارات المنصات.',
  },
];

export function DashboardPage({
  workspace,
  preferences,
  onNavigate,
}: DashboardPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);

  const company = workspace.company!;
  const activeActivity =
    BUSINESS_ACTIVITIES.find((a) => a.id === company.activity) ?? BUSINESS_ACTIVITIES[0];
  const activeCurrency =
    CURRENCIES.find((c) => c.code === company.currencyCode) ?? CURRENCIES[0];

  const stats = useMemo(() => {
    const income = computeIncomeStatement(workspace.accounts);
    const cashBalance = workspace.accounts
      .filter((a) => a.isCashOrBank)
      .reduce((s, a) => s + a.balance, 0);
    const receivables = workspace.contacts
      .filter((c) => c.type === 'customer' || c.type === 'both')
      .reduce((s, c) => s + Math.max(0, c.balance), 0);
    const inventoryVal = workspace.products.reduce(
      (s, p) => s + (p.trackInventory ? Math.max(0, p.stockQty) * p.costPrice : 0),
      0,
    );
    return {
      revenue: income.totalRevenue,
      netProfit: income.netProfit,
      cashBalance,
      receivables,
      inventoryVal,
    };
  }, [workspace]);

  const kpis = [
    { label: 'إجمالي المبيعات والإيرادات', value: stats.revenue, note: `${workspace.documents.length} مستند مسجّل` },
    { label: 'السيولة (الصناديق والبنوك)', value: stats.cashBalance, note: `${workspace.vouchers.length} سند قبض وصرف` },
    { label: 'ذمم العملاء المستحقة', value: stats.receivables, note: `${workspace.contacts.length} عميل ومورد` },
    { label: 'صافي الربح / الخسارة', value: stats.netProfit, note: `${workspace.journalEntries.length} قيد محاسبي مرحّل` },
  ];

  return (
    <div className="space-y-6 md:space-y-7 anim-page-enter">
      {/* Executive Luxury Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-gold-soft bg-navy-950 text-silver-100 shadow-[0_20px_50px_-28px_rgba(5,11,24,0.65)]">
        {!heroImgError && (
          <img
            src={APP_ASSETS.heroVaultBg}
            alt="خلفية معمارية ملكية"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 h-full w-full object-cover object-left opacity-50"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-l from-navy-950/96 via-navy-950/88 to-navy-950/55"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 px-6 py-6 md:px-8 md:py-7">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-gold-300">
              {company.name} · {company.branchName} · {activeActivity.title}
            </p>
            <h1 className="text-2xl md:text-3xl font-bold leading-snug">
              <span className="text-gold-metallic">{APP_IDENTITY.name}</span>
              <span className="text-silver-200 font-semibold text-base md:text-lg mr-3">
                — {APP_IDENTITY.slogan}
              </span>
            </h1>
            <p className="text-xs md:text-sm leading-relaxed text-silver-300">
              {activeActivity.dashboardHeadline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="surface-gold-cta inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-xs md:text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>الفواتير والمحاسبة المتكاملة</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-silver-200/22 bg-navy-900/75 px-4 text-xs md:text-sm font-semibold text-silver-100 hover:border-gold-400/50 hover:text-gold-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>التقارير المالية</span>
            </button>
          </div>
        </div>
      </section>

      {/* Live Adaptive Executive KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {kpis.map((metric, idx) => (
          <div
            key={metric.label}
            style={{ animationDelay: `${idx * 45}ms` }}
            className="anim-card-rise surface-royal rounded-2xl p-4 md:p-5 flex flex-col justify-between gap-2.5"
          >
            <p className="text-xs font-medium text-body">{metric.label}</p>
            <p className="text-xl md:text-2xl font-bold text-heading">
              <MoneyText
                amount={metric.value}
                symbol={activeCurrency.symbol}
                minorUnits={activeCurrency.minorUnits}
                numeralStyle={preferences.numeralStyle}
                symbolClassName="text-xs font-semibold text-accent"
              />
            </p>
            <p className="text-[11px] text-subtle pt-2 border-t hairline-divider">{metric.note}</p>
          </div>
        ))}
      </section>

      {/* Streamlined 6 Core Executive Modules (no redundant walls of text) */}
      <section className="space-y-4">
        <h2 className="text-base md:text-lg font-bold text-heading">الأقسام الرئيسية</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CORE_DEPARTMENTS.map((dept) => (
            <button
              key={dept.id}
              type="button"
              onClick={() => onNavigate(dept.page)}
              className="surface-royal-interactive rounded-2xl p-5 text-right flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-subtle border hairline-divider text-accent">
                    <PageIcon page={dept.page} className="h-5 w-5" />
                  </span>
                  <h3 className="text-sm font-bold text-heading">{dept.title}</h3>
                </div>
                <ArrowLeft className="h-4 w-4 shrink-0 text-accent mt-1" aria-hidden="true" />
              </div>
              <p className="text-xs leading-relaxed text-body">{dept.summary}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Compact Recent Activity */}
      <section className="surface-royal rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b hairline-divider">
          <h2 className="text-sm font-bold text-heading">أحدث العمليات المسجّلة</h2>
          <button
            type="button"
            onClick={() => onNavigate('invoices')}
            className="text-xs font-semibold text-accent hover:underline cursor-pointer"
          >
            إدارة الفواتير والقيود
          </button>
        </div>
        {workspace.auditLogs.length === 0 ? (
          <p className="p-6 text-center text-xs text-subtle">
            جاهز للعمل — ابدأ بإضافة أول عميل أو صنف أو إصدار أول فاتورة.
          </p>
        ) : (
          <ul className="divide-y hairline-divider text-xs">
            {workspace.auditLogs.slice(0, 5).map((log) => (
              <li key={log.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="font-medium text-heading truncate">{log.summary}</span>
                <span className="text-[11px] text-subtle shrink-0">
                  {log.createdAtIso ? new Date(log.createdAtIso).toLocaleDateString('ar') : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
