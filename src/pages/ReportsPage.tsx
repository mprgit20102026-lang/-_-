import { useMemo } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { CURRENCIES } from '../data/reference';
import {
  computeBalanceSheet,
  computeIncomeStatement,
  computeTrialBalance,
} from '../lib/erpEngine';
import { exportMultiSheetExcel } from '../lib/exportUtils';
import type { ErpWorkspaceData, PageId, WorkspacePreferences } from '../types/erp';
import { MoneyText } from '../components/MoneyText';

interface ReportsPageProps {
  workspace: ErpWorkspaceData;
  preferences: WorkspacePreferences;
  onNavigate: (page: PageId) => void;
}

export function ReportsPage({ workspace, preferences, onNavigate }: ReportsPageProps) {
  const company = workspace.company!;
  const currency = CURRENCIES.find((c) => c.code === company.currencyCode) ?? CURRENCIES[0];

  const income = useMemo(() => computeIncomeStatement(workspace.accounts), [workspace.accounts]);
  const balanceSheet = useMemo(() => computeBalanceSheet(workspace.accounts), [workspace.accounts]);
  const trialBalance = useMemo(() => computeTrialBalance(workspace.accounts), [workspace.accounts]);

  const cashFlow = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const v of workspace.vouchers) {
      if (v.status === 'reversed') continue;
      if (v.voucherType === 'receipt') inflow += v.amount;
      else outflow += v.amount;
    }
    return { inflow, outflow, net: inflow - outflow };
  }, [workspace.vouchers]);

  const handleExportAll = () => {
    exportMultiSheetExcel(`التقرير-الشامل-${company.fiscalYear}.xlsx`, [
      {
        name: 'ملخص الأداء',
        rows: [
          { المؤشر: 'إجمالي الإيرادات', القيمة: income.totalRevenue },
          { المؤشر: 'إجمالي المصروفات والتكاليف', القيمة: income.totalExpenses },
          { المؤشر: 'صافي الربح / الخسارة', القيمة: income.netProfit },
          { المؤشر: 'إجمالي الأصول', القيمة: balanceSheet.totalAssets },
          { المؤشر: 'إجمالي الخصوم', القيمة: balanceSheet.totalLiabilities },
          { المؤشر: 'حقوق الملكية', القيمة: balanceSheet.totalEquityWithNetIncome },
          { المؤشر: 'صافي التدفق من السندات', القيمة: cashFlow.net },
        ],
      },
      {
        name: 'ميزان المراجعة',
        rows: trialBalance.rows.map((r) => ({
          الرمز: r.code,
          الحساب: r.name,
          مدين: r.debitBalance,
          دائن: r.creditBalance,
        })),
      },
      {
        name: 'سجل التدقيق',
        rows: workspace.auditLogs.map((l) => ({
          الإجراء: l.action,
          البيان: l.summary,
          المستخدم: l.actorEmail || '',
          التاريخ: l.createdAtIso || '',
        })),
      },
    ]);
  };

  return (
    <div className="space-y-6 anim-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-heading">التقارير والتحليلات المالية</h1>
          <p className="mt-1 text-xs sm:text-sm text-subtle">
            مستخرجة مباشرةً ولحظياً من القيود والفواتير والسندات المرحلة دون أي أرقام تقديرية أو وهمية.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportAll}
          className="surface-gold-cta inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-xs cursor-pointer self-start sm:self-auto"
        >
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          <span>تصدير التقرير الشامل (Excel)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="surface-royal rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-heading border-b hairline-divider pb-3">قائمة الدخل والأرباح والخسائر</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-body">الإيرادات</span><span className="font-mono font-bold text-heading">{income.totalRevenue.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between"><span className="text-body">تكلفة البضاعة المباعة</span><span className="font-mono text-heading">{income.totalCogs.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between"><span className="text-body">مجمل الربح</span><span className="font-mono font-semibold text-accent">{income.grossProfit.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between"><span className="text-body">المصروفات التشغيلية</span><span className="font-mono text-heading">{income.totalOperatingExpenses.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between border-t hairline-divider pt-2.5 text-sm font-bold">
              <span className="text-heading">صافي الربح / الخسارة</span>
              <MoneyText amount={income.netProfit} symbol={currency.symbol} minorUnits={currency.minorUnits} numeralStyle={preferences.numeralStyle} symbolClassName="text-xs text-accent" />
            </div>
          </div>
        </section>

        <section className="surface-royal rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b hairline-divider pb-3">
            <h2 className="text-base font-bold text-heading">المركز المالي (الميزانية)</h2>
            <span className="text-[11px] font-semibold text-accent">
              {balanceSheet.isBalanced ? 'متوازنة' : 'راجع القيود'}
            </span>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-body">إجمالي الأصول</span><span className="font-mono font-bold text-heading">{balanceSheet.totalAssets.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between"><span className="text-body">الخصوم والالتزامات</span><span className="font-mono text-heading">{balanceSheet.totalLiabilities.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between"><span className="text-body">حقوق الملكية</span><span className="font-mono text-heading">{balanceSheet.totalEquityWithNetIncome.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between border-t hairline-divider pt-2.5 text-sm font-bold">
              <span className="text-heading">إجمالي الالتزامات وحقوق الملكية</span>
              <MoneyText amount={balanceSheet.totalLiabilitiesAndEquity} symbol={currency.symbol} minorUnits={currency.minorUnits} numeralStyle={preferences.numeralStyle} symbolClassName="text-xs text-accent" />
            </div>
          </div>
        </section>

        <section className="surface-royal rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-heading border-b hairline-divider pb-3">التدفقات النقدية (السندات)</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-body">المقبوضات النقدية والبنكية</span><span className="font-mono text-emerald-600 dark:text-emerald-400">{cashFlow.inflow.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between"><span className="text-body">المدفوعات والمصروفات</span><span className="font-mono text-rose-500">{cashFlow.outflow.toFixed(currency.minorUnits)}</span></div>
            <div className="flex justify-between border-t hairline-divider pt-2.5 text-sm font-bold">
              <span className="text-heading">صافي الحركة النقدية</span>
              <MoneyText amount={cashFlow.net} symbol={currency.symbol} minorUnits={currency.minorUnits} numeralStyle={preferences.numeralStyle} symbolClassName="text-xs text-accent" />
            </div>
          </div>
        </section>

        <section className="surface-royal rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b hairline-divider pb-3">
            <h2 className="text-base font-bold text-heading">آخر حركات سجل التدقيق</h2>
            <button type="button" onClick={() => onNavigate('invoices')} className="text-xs font-semibold text-accent hover:underline cursor-pointer">
              فتح المركز المتكامل
            </button>
          </div>
          {workspace.auditLogs.length === 0 ? (
            <p className="text-xs text-subtle py-3">لا توجد عمليات مسجلة بعد.</p>
          ) : (
            <ul className="space-y-2 text-xs max-h-40 overflow-y-auto">
              {workspace.auditLogs.slice(0, 6).map((log) => (
                <li key={log.id} className="flex items-start justify-between gap-2 border-b hairline-divider pb-1.5 last:border-0">
                  <span className="text-heading">{log.summary}</span>
                  <span className="text-[10px] text-subtle shrink-0">
                    {log.createdAtIso ? new Date(log.createdAtIso).toLocaleDateString('ar') : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
