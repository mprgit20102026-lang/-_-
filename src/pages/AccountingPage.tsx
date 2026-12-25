import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  Plus,
  RotateCcw,
  Scale,
  Trash2,
} from 'lucide-react';
import { CURRENCIES } from '../data/reference';
import { validateDoubleEntry } from '../lib/accounting';
import {
  computeBalanceSheet,
  computeIncomeStatement,
  computeTrialBalance,
  makeSafeId,
} from '../lib/erpEngine';
import { exportMultiSheetExcel, exportRowsToExcel } from '../lib/exportUtils';
import {
  deleteCustomAccount,
  postManualJournalEntry,
  postVoucher,
  reverseJournalEntry,
  runFiscalClosing,
  saveAccount,
} from '../services/erpStore';
import type {
  AccountNature,
  AccountRecord,
  AccountType,
  ErpWorkspaceData,
  JournalEntryRecord,
  JournalLineInput,
  JournalLineRecord,
  VoucherType,
  WorkspacePreferences,
} from '../types/erp';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MoneyText } from '../components/MoneyText';

interface AccountingPageProps {
  user: User;
  workspace: ErpWorkspaceData;
  preferences: WorkspacePreferences;
  onRefresh: () => Promise<void>;
  embedded?: boolean;
}

type AccountingTab = 'journal' | 'vouchers' | 'accounts' | 'statements' | 'closing';

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  asset: 'أصول',
  liability: 'خصوم والتزامات',
  equity: 'حقوق ملكية',
  revenue: 'إيرادات',
  expense: 'مصروفات وتكاليف',
};

export function AccountingPage({
  user,
  workspace,
  preferences,
  onRefresh,
  embedded = false,
}: AccountingPageProps) {
  const company = workspace.company!;
  const currency = CURRENCIES.find((c) => c.code === company.currencyCode) ?? CURRENCIES[0];

  const [tab, setTab] = useState<AccountingTab>('journal');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Manual Journal Composer
  const today = new Date().toISOString().slice(0, 10);
  const [jnlDate, setJnlDate] = useState(today);
  const [jnlMemo, setJnlMemo] = useState('');
  const [jnlToken, setJnlToken] = useState(() => makeSafeId('mj'));
  const [lines, setLines] = useState<JournalLineInput[]>([
    { id: 'l-1', accountCode: '1101', accountName: 'الصندوق الرئيسي', debit: '', credit: '' },
    { id: 'l-2', accountCode: '4101', accountName: 'إيرادات المبيعات والخدمات', debit: '', credit: '' },
  ]);

  // Voucher Form
  const [vType, setVType] = useState<VoucherType>('receipt');
  const [vDate, setVDate] = useState(today);
  const [vAmount, setVAmount] = useState('');
  const [vTreasuryId, setVTreasuryId] = useState(
    workspace.accounts.find((a) => a.isCashOrBank)?.id || 'acc_1101',
  );
  const [vCounterId, setVCounterId] = useState(
    workspace.accounts.find((a) => !a.isCashOrBank)?.id || 'acc_1103',
  );
  const [vContactId, setVContactId] = useState('');
  const [vMemo, setVMemo] = useState('');
  const [vMethod, setVMethod] = useState('نقدي');
  const [vToken, setVToken] = useState(() => makeSafeId('mv'));

  // New Account Form
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('expense');
  const [accNature, setAccNature] = useState<AccountNature>('debit');
  const [accCash, setAccCash] = useState(false);
  const [accOpening, setAccOpening] = useState('0');

  // Confirm Dialogs
  const [reverseTarget, setReverseTarget] = useState<JournalEntryRecord | null>(null);
  const [deleteAccTarget, setDeleteAccTarget] = useState<AccountRecord | null>(null);
  const [closingOpen, setClosingOpen] = useState(false);

  const validation = useMemo(() => validateDoubleEntry(lines), [lines]);
  const cashAccounts = useMemo(
    () => workspace.accounts.filter((a) => a.isCashOrBank),
    [workspace.accounts],
  );
  const trialBalance = useMemo(() => computeTrialBalance(workspace.accounts), [workspace.accounts]);
  const income = useMemo(() => computeIncomeStatement(workspace.accounts), [workspace.accounts]);
  const balanceSheet = useMemo(() => computeBalanceSheet(workspace.accounts), [workspace.accounts]);

  const cashTotal = useMemo(
    () => cashAccounts.reduce((s, a) => s + a.balance, 0),
    [cashAccounts],
  );

  const handleSelectAccountForLine = (lineId: string, accountCode: string) => {
    const acc = workspace.accounts.find((a) => a.code === accountCode);
    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? { ...l, accountCode, accountName: acc ? acc.name : l.accountName }
          : l,
      ),
    );
  };

  const handlePostJournal = async () => {
    setError(null);
    setNotice(null);
    if (!validation.isBalanced) {
      setError('لا يمكن ترحيل قيد غير متوازن. يرجى مراجعة المدين والدائن والحسابات.');
      return;
    }
    const mappedLines: JournalLineRecord[] = [];
    for (const l of lines) {
      const debit = Number(l.debit.replace(/,/g, '')) || 0;
      const credit = Number(l.credit.replace(/,/g, '')) || 0;
      if (debit === 0 && credit === 0) continue;
      const acc = workspace.accounts.find((a) => a.code === l.accountCode.trim());
      if (!acc) {
        setError(`الحساب رقم ${l.accountCode} غير موجود في دليل الحسابات.`);
        return;
      }
      mappedLines.push({
        accountId: acc.id,
        accountCode: acc.code,
        accountName: acc.name,
        debit,
        credit,
        memo: jnlMemo.trim() || 'قيد يومية يدوي',
      });
    }

    setBusy(true);
    try {
      const res = await postManualJournalEntry({
        user,
        companyId: company.id,
        date: jnlDate,
        memo: jnlMemo.trim() || 'قيد يومية يدوي',
        lines: mappedLines,
        idempotencyToken: jnlToken,
      });
      setJnlToken(makeSafeId('mj'));
      setJnlMemo('');
      setLines([
        { id: 'l-1', accountCode: '1101', accountName: 'الصندوق الرئيسي', debit: '', credit: '' },
        { id: 'l-2', accountCode: '4101', accountName: 'إيرادات المبيعات والخدمات', debit: '', credit: '' },
      ]);
      await onRefresh();
      setNotice(
        res.duplicate
          ? 'تم تجاهل التكرار: هذا القيد مرحّل مسبقاً.'
          : `تم ترحيل القيد المحاسبي بنجاح برقم ${res.entryNumber}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر ترحيل القيد.');
    } finally {
      setBusy(false);
    }
  };

  const handlePostVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const treasury = workspace.accounts.find((a) => a.id === vTreasuryId);
    const counter = workspace.accounts.find((a) => a.id === vCounterId);
    const amount = Number(vAmount) || 0;
    if (!treasury || !counter || amount <= 0) {
      setError('اختر حساب الخزينة والحساب المقابل وأدخل مبلغاً أكبر من صفر.');
      return;
    }
    const contact = workspace.contacts.find((c) => c.id === vContactId);
    setBusy(true);
    try {
      const res = await postVoucher({
        user,
        companyId: company.id,
        voucherType: vType,
        date: vDate,
        amount,
        currencyCode: company.currencyCode,
        paymentMethod: vMethod,
        treasuryAccount: treasury,
        counterAccount: counter,
        contactId: contact?.id,
        contactName: contact?.name,
        memo: vMemo.trim(),
        idempotencyToken: vToken,
      });
      setVToken(makeSafeId('mv'));
      setVAmount('');
      setVMemo('');
      await onRefresh();
      setNotice(
        res.duplicate
          ? 'تم منع التكرار: السند مسجل مسبقاً.'
          : `تم ترحيل ${vType === 'receipt' ? 'سند القبض' : 'سند الصرف'} رقم ${res.voucherNumber} مع قيده الآلي.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر ترحيل السند.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!accCode.trim() || !accName.trim()) {
      setError('أدخل رمز الحساب واسمه.');
      return;
    }
    if (workspace.accounts.some((a) => a.code === accCode.trim())) {
      setError('رمز الحساب مستخدم مسبقاً.');
      return;
    }
    setBusy(true);
    try {
      await saveAccount({
        user,
        companyId: company.id,
        code: accCode.trim(),
        name: accName.trim(),
        type: accType,
        nature: accNature,
        isCashOrBank: accCash,
        openingBalance: Number(accOpening) || 0,
      });
      setAccCode('');
      setAccName('');
      setAccOpening('0');
      setAccCash(false);
      await onRefresh();
      setNotice('تمت إضافة الحساب إلى الدليل المحاسبي بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة الحساب.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReverse = async () => {
    if (!reverseTarget) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await reverseJournalEntry({
        user,
        companyId: company.id,
        entry: reverseTarget,
        date: today,
      });
      setReverseTarget(null);
      await onRefresh();
      setNotice('تم إنشاء القيد العكسي الموثق وتحديث أرصدة الحسابات بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر عكس القيد.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!deleteAccTarget) return;
    setBusy(true);
    setError(null);
    try {
      await deleteCustomAccount(company.id, deleteAccTarget.id);
      setDeleteAccTarget(null);
      await onRefresh();
      setNotice('تم حذف الحساب غير المستخدم بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'لا يمكن حذف حساب نظامي أو برصيد غير صفري.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmClosing = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await runFiscalClosing({
        user,
        companyId: company.id,
        accounts: workspace.accounts,
        date: today,
      });
      setClosingOpen(false);
      await onRefresh();
      setNotice(`تم إقفال الفترة المالية بقيد رقم ${res.entryNumber} وترحيل الصافي إلى الأرباح المبقاة.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إقفال الفترة.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportFinancialPack = () => {
    exportMultiSheetExcel(`التقارير-المالية-${company.fiscalYear}.xlsx`, [
      {
        name: 'ميزان المراجعة',
        rows: trialBalance.rows.map((r) => ({
          الرمز: r.code,
          الحساب: r.name,
          النوع: ACCOUNT_TYPE_LABELS[r.type],
          مدين: r.debitBalance,
          دائن: r.creditBalance,
        })),
      },
      {
        name: 'الأرباح والخسائر',
        rows: [
          { البند: 'إجمالي الإيرادات', القيمة: income.totalRevenue },
          { البند: 'تكلفة المبيعات', القيمة: income.totalCogs },
          { البند: 'مجمل الربح', القيمة: income.grossProfit },
          { البند: 'المصروفات التشغيلية', القيمة: income.totalOperatingExpenses },
          { البند: 'صافي الربح / الخسارة', القيمة: income.netProfit },
        ],
      },
      {
        name: 'القيود اليومية',
        rows: workspace.journalEntries.map((j) => ({
          رقم_القيد: j.entryNumber,
          التاريخ: j.date,
          البيان: j.memo || '',
          مدين: j.totalDebit,
          دائن: j.totalCredit,
          الحالة: j.status === 'posted' ? 'مرحّل' : 'معكوس',
        })),
      },
    ]);
  };

  return (
    <div className="space-y-6 anim-page-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        {!embedded && (
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-heading">مدونة الحسابات والمالية</h1>
            <p className="mt-1 text-xs sm:text-sm text-subtle">
              دليل الحسابات، القيود المزدوجة غير القابلة للحذف، السندات، الصندوق والبنوك، والحسابات الختامية.
            </p>
          </div>
        )}

        <div className="segment-track flex items-center gap-1 rounded-xl p-1 overflow-x-auto">
          {(
            [
              { id: 'journal', label: 'القيود واليومية' },
              { id: 'vouchers', label: 'سندات القبض والصرف' },
              { id: 'accounts', label: 'دليل الحسابات' },
              { id: 'statements', label: 'الأرباح والميزانية' },
              { id: 'closing', label: 'الإقفال الختامي' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id ? 'segment-active' : 'segment-idle'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Financial Snapshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: 'الصناديق والبنوك', amount: cashTotal },
          { label: 'إجمالي الإيرادات', amount: income.totalRevenue },
          { label: 'إجمالي المصروفات', amount: income.totalExpenses },
          { label: 'صافي الربح / الخسارة', amount: income.netProfit },
        ].map((kpi) => (
          <div key={kpi.label} className="surface-royal rounded-2xl p-4">
            <p className="text-xs text-subtle">{kpi.label}</p>
            <p className="mt-1.5 text-xl font-bold text-heading">
              <MoneyText
                amount={kpi.amount}
                symbol={currency.symbol}
                minorUnits={currency.minorUnits}
                numeralStyle={preferences.numeralStyle}
                symbolClassName="text-xs font-semibold text-accent"
              />
            </p>
          </div>
        ))}
      </div>

      {notice && (
        <div role="status" className="surface-royal flex items-center gap-2 rounded-xl border border-emerald-500/40 px-4 py-3 text-xs font-semibold text-heading">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="surface-royal rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-heading">
          {error}
        </div>
      )}

      {tab === 'journal' && (
        <div className="space-y-6">
          <section className="surface-royal rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b hairline-divider pb-4">
              <div className="flex items-center gap-2.5">
                <Scale className="h-5 w-5 text-accent" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold text-heading">إدخال وترحيل قيد يومية مزدوج</h2>
                  <p className="text-[11px] text-subtle">
                    يتحقق النظام من توازن المدين والدائن تلقائياً ويمنع الحذف المباشر بعد الترحيل.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setLines((prev) => [
                    ...prev,
                    { id: makeSafeId('jl'), accountCode: '', accountName: '', debit: '', credit: '' },
                  ])
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border hairline-divider bg-surface-subtle px-3.5 text-xs font-semibold text-heading cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>إضافة سطر</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <label htmlFor="jnl-date" className="text-xs font-medium text-body">التاريخ</label>
                <input id="jnl-date" type="date" value={jnlDate} onChange={(e) => setJnlDate(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-xs" />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="jnl-memo" className="text-xs font-medium text-body">بيان القيد</label>
                <input id="jnl-memo" maxLength={500} value={jnlMemo} onChange={(e) => setJnlMemo(e.target.value)} placeholder="مثال: إيداع رأس مال أو مصروف إيجار شهري" className="field-control min-h-[40px] w-full rounded-xl px-3 text-xs" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] text-xs">
                <thead>
                  <tr className="border-b hairline-divider text-subtle">
                    <th className="py-2 px-2 text-right font-semibold">الحساب من الدليل</th>
                    <th className="py-2 px-2 text-right font-semibold w-32">مدين</th>
                    <th className="py-2 px-2 text-right font-semibold w-32">دائن</th>
                    <th className="py-2 px-2 text-center font-semibold w-12">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-divider">
                  {lines.map((line) => (
                    <tr key={line.id}>
                      <td className="p-2">
                        <select
                          value={line.accountCode}
                          onChange={(e) => handleSelectAccountForLine(line.id, e.target.value)}
                          className="select-rtl min-h-[40px] w-full rounded-lg text-xs"
                        >
                          <option value="">اختر حساباً...</option>
                          {workspace.accounts.map((a) => (
                            <option key={a.id} value={a.code}>
                              {a.code} — {a.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          dir="ltr"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={line.debit}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l) => (l.id === line.id ? { ...l, debit: e.target.value } : l)),
                            )
                          }
                          className="field-control min-h-[40px] w-full rounded-lg px-3 text-right font-mono text-xs"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          dir="ltr"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={line.credit}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((l) => (l.id === line.id ? { ...l, credit: e.target.value } : l)),
                            )
                          }
                          className="field-control min-h-[40px] w-full rounded-lg px-3 text-right font-mono text-xs"
                        />
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          disabled={lines.length <= 2}
                          onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                          aria-label="حذف السطر"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-subtle hover:bg-surface-subtle disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t hairline-divider pt-4 text-xs">
              <div className="flex flex-wrap items-center gap-5">
                <span>إجمالي المدين: <strong className="font-mono text-heading">{validation.totalDebit.toFixed(currency.minorUnits)}</strong></span>
                <span>إجمالي الدائن: <strong className="font-mono text-heading">{validation.totalCredit.toFixed(currency.minorUnits)}</strong></span>
                <span className={validation.isBalanced ? 'font-bold text-emerald-600 dark:text-emerald-400' : 'font-bold text-accent'}>
                  الفرق: {validation.difference.toFixed(currency.minorUnits)}
                </span>
              </div>
              <button
                type="button"
                disabled={busy || !validation.isBalanced}
                onClick={() => void handlePostJournal()}
                className="surface-gold-cta min-h-[42px] rounded-xl px-6 text-xs sm:text-sm cursor-pointer disabled:opacity-45"
              >
                {busy ? 'جارٍ الترحيل...' : 'ترحيل القيد في الدفتر'}
              </button>
            </div>
          </section>

          <section className="surface-royal rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b hairline-divider">
              <h3 className="text-sm font-bold text-heading">
                سجل القيود اليومية المرحلة ({workspace.journalEntries.length})
              </h3>
              <button
                type="button"
                onClick={() =>
                  exportRowsToExcel(
                    'القيود-اليومية.xlsx',
                    'القيود',
                    workspace.journalEntries.map((j) => ({
                      الرقم: j.entryNumber,
                      التاريخ: j.date,
                      البيان: j.memo || '',
                      مدين: j.totalDebit,
                      دائن: j.totalCredit,
                      الحالة: j.status === 'posted' ? 'مرحّل' : 'معكوس',
                    })),
                  )
                }
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border hairline-divider bg-surface-subtle px-3 text-xs font-semibold text-heading cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>تصدير Excel</span>
              </button>
            </div>

            {workspace.journalEntries.length === 0 ? (
              <p className="p-8 text-center text-xs text-subtle">لا توجد قيود مرحلة بعد.</p>
            ) : (
              <div className="divide-y hairline-divider">
                {workspace.journalEntries.map((j) => (
                  <div key={j.id} className="p-4 sm:px-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-accent">{j.entryNumber}</span>
                        <span className="text-xs text-subtle">{j.date}</span>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${j.status === 'posted' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-slate-500/20 text-subtle'}`}>
                          {j.status === 'posted' ? 'مرحّل' : 'معكوس'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold text-heading">
                          {j.totalDebit.toFixed(currency.minorUnits)} {currency.symbol}
                        </span>
                        {j.status === 'posted' && j.sourceType !== 'reversal' && (
                          <button
                            type="button"
                            onClick={() => setReverseTarget(j)}
                            className="inline-flex items-center gap-1 rounded-lg border hairline-divider bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-heading hover:border-gold-soft cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3 text-accent" aria-hidden="true" />
                            <span>قيد عكسي</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {j.memo && <p className="text-xs text-body">{j.memo}</p>}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-subtle">
                      {j.lines.map((ln, idx) => (
                        <div key={idx} className="flex justify-between rounded-lg bg-surface-subtle px-3 py-1.5">
                          <span>{ln.accountCode} · {ln.accountName}</span>
                          <span className="font-mono text-heading">
                            {ln.debit > 0 ? `مدين ${ln.debit.toFixed(currency.minorUnits)}` : `دائن ${ln.credit.toFixed(currency.minorUnits)}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'vouchers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={(e) => void handlePostVoucher(e)} className="lg:col-span-5 surface-royal rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-heading">إصدار سند قبض أو صرف</h2>
            <div className="segment-track grid grid-cols-2 gap-1 rounded-xl p-1">
              <button type="button" onClick={() => setVType('receipt')} className={`min-h-[38px] rounded-lg text-xs cursor-pointer ${vType === 'receipt' ? 'segment-active' : 'segment-idle'}`}>سند قبض</button>
              <button type="button" onClick={() => setVType('payment')} className={`min-h-[38px] rounded-lg text-xs cursor-pointer ${vType === 'payment' ? 'segment-active' : 'segment-idle'}`}>سند صرف</button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="v-date" className="text-xs text-body">التاريخ</label>
                <input id="v-date" type="date" value={vDate} onChange={(e) => setVDate(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-xs" />
              </div>
              <div className="space-y-1">
                <label htmlFor="v-amount" className="text-xs text-body">المبلغ ({currency.symbol})</label>
                <input id="v-amount" dir="ltr" type="number" min="0.01" step="any" required value={vAmount} onChange={(e) => setVAmount(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="v-treasury" className="text-xs text-body">حساب الصندوق / البنك</label>
              <select id="v-treasury" value={vTreasuryId} onChange={(e) => setVTreasuryId(e.target.value)} className="select-rtl min-h-[40px] w-full rounded-xl text-xs">
                {cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="v-counter" className="text-xs text-body">الحساب المقابل</label>
              <select id="v-counter" value={vCounterId} onChange={(e) => setVCounterId(e.target.value)} className="select-rtl min-h-[40px] w-full rounded-xl text-xs">
                {workspace.accounts.filter((a) => a.id !== vTreasuryId).map((a) => (
                  <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="v-contact" className="text-xs text-body">العميل / المورد (اختياري)</label>
              <select id="v-contact" value={vContactId} onChange={(e) => setVContactId(e.target.value)} className="select-rtl min-h-[40px] w-full rounded-xl text-xs">
                <option value="">بدون جهة محددة</option>
                {workspace.contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="v-method" className="text-xs text-body">الطريقة</label>
                <select id="v-method" value={vMethod} onChange={(e) => setVMethod(e.target.value)} className="select-rtl min-h-[40px] w-full rounded-xl text-xs">
                  <option value="نقدي">نقدي</option>
                  <option value="تحويل بنكي">تحويل بنكي</option>
                  <option value="شيك">شيك</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="v-memo" className="text-xs text-body">البيان</label>
                <input id="v-memo" maxLength={400} value={vMemo} onChange={(e) => setVMemo(e.target.value)} placeholder="وصف الحركة" className="field-control min-h-[40px] w-full rounded-xl px-3 text-xs" />
              </div>
            </div>

            <button type="submit" disabled={busy} className="surface-gold-cta flex min-h-[44px] w-full items-center justify-center rounded-xl text-xs sm:text-sm cursor-pointer disabled:opacity-50">
              {busy ? 'جارٍ الترحيل...' : vType === 'receipt' ? 'ترحيل سند القبض' : 'ترحيل سند الصرف'}
            </button>
          </form>

          <div className="lg:col-span-7 surface-royal rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b hairline-divider">
              <h3 className="text-sm font-bold text-heading">سجل السندات ({workspace.vouchers.length})</h3>
            </div>
            {workspace.vouchers.length === 0 ? (
              <p className="p-8 text-center text-xs text-subtle">لا توجد سندات قبض أو صرف مسجلة بعد.</p>
            ) : (
              <div className="divide-y hairline-divider">
                {workspace.vouchers.map((v) => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-bold text-heading">
                        <span className="font-mono text-accent ml-2">{v.voucherNumber}</span>
                        {v.voucherType === 'receipt' ? 'سند قبض' : 'سند صرف'}
                        {v.contactName ? ` — ${v.contactName}` : ''}
                      </p>
                      <p className="text-[11px] text-subtle">
                        {v.date} · {v.treasuryAccountName} ⇄ {v.counterAccountName}
                        {v.memo ? ` · ${v.memo}` : ''}
                      </p>
                    </div>
                    <MoneyText
                      amount={v.amount}
                      symbol={currency.symbol}
                      minorUnits={currency.minorUnits}
                      numeralStyle={preferences.numeralStyle}
                      symbolClassName="text-[11px] text-accent"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'accounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={(e) => void handleCreateAccount(e)} className="lg:col-span-4 surface-royal rounded-2xl p-5 space-y-3.5">
            <h2 className="text-base font-bold text-heading">إضافة حساب جديد للدليل</h2>
            <div className="space-y-1">
              <label htmlFor="acc-code" className="text-xs text-body">رمز الحساب</label>
              <input id="acc-code" dir="ltr" required maxLength={20} placeholder="5205" value={accCode} onChange={(e) => setAccCode(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
            <div className="space-y-1">
              <label htmlFor="acc-name" className="text-xs text-body">اسم الحساب</label>
              <input id="acc-name" required maxLength={120} placeholder="مثال: مصروفات التسويق" value={accName} onChange={(e) => setAccName(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="acc-type" className="text-xs text-body">التصنيف</label>
                <select id="acc-type" value={accType} onChange={(e) => setAccType(e.target.value as AccountType)} className="select-rtl min-h-[40px] w-full rounded-xl text-xs">
                  {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="acc-nature" className="text-xs text-body">الطبيعة</label>
                <select id="acc-nature" value={accNature} onChange={(e) => setAccNature(e.target.value as AccountNature)} className="select-rtl min-h-[40px] w-full rounded-xl text-xs">
                  <option value="debit">مدين</option>
                  <option value="credit">دائن</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="acc-open" className="text-xs text-body">رصيد افتتاحي</label>
              <input id="acc-open" dir="ltr" type="number" step="any" value={accOpening} onChange={(e) => setAccOpening(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
            <label className="flex items-center gap-2 text-xs text-body cursor-pointer">
              <input type="checkbox" checked={accCash} onChange={(e) => setAccCash(e.target.checked)} className="rounded accent-amber-500" />
              <span>حساب صندوق أو بنك / محفظة نقدية</span>
            </label>
            <button type="submit" disabled={busy} className="surface-gold-cta flex min-h-[42px] w-full items-center justify-center rounded-xl text-xs sm:text-sm cursor-pointer disabled:opacity-50">
              إضافة الحساب
            </button>
          </form>

          <div className="lg:col-span-8 surface-royal rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b hairline-divider">
              <h3 className="text-sm font-bold text-heading">دليل الحسابات المعتمد ({workspace.accounts.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-xs">
                <thead className="bg-surface-subtle text-subtle">
                  <tr>
                    <th className="py-2.5 px-4 text-right font-semibold">الرمز</th>
                    <th className="py-2.5 px-4 text-right font-semibold">اسم الحساب</th>
                    <th className="py-2.5 px-4 text-right font-semibold">التصنيف</th>
                    <th className="py-2.5 px-4 text-left font-semibold">الرصيد الحالي</th>
                    <th className="py-2.5 px-4 text-center font-semibold w-16">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-divider">
                  {workspace.accounts.map((acc) => (
                    <tr key={acc.id} className="hover:bg-surface-subtle/50">
                      <td className="py-2.5 px-4 font-mono font-bold text-accent">{acc.code}</td>
                      <td className="py-2.5 px-4 font-semibold text-heading">{acc.name}</td>
                      <td className="py-2.5 px-4 text-subtle">{ACCOUNT_TYPE_LABELS[acc.type]} · {acc.nature === 'debit' ? 'مدين' : 'دائن'}</td>
                      <td className="py-2.5 px-4 text-left font-mono font-semibold text-heading">
                        {acc.balance.toFixed(currency.minorUnits)} {currency.symbol}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        {acc.isSystem ? (
                          <span title="حساب نظامي محمي"><Lock className="mx-auto h-3.5 w-3.5 text-subtle" aria-hidden="true" /></span>
                        ) : (
                          <button
                            type="button"
                            disabled={acc.balance !== 0}
                            onClick={() => setDeleteAccTarget(acc)}
                            title={acc.balance !== 0 ? 'لا يمكن حذف حساب ذي رصيد' : 'حذف الحساب'}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'statements' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleExportFinancialPack}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-gold-soft bg-surface-subtle px-4 text-xs font-semibold text-heading cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>تصدير الحزمة المالية الكاملة (Excel)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="surface-royal rounded-2xl p-5 space-y-3">
              <h3 className="text-base font-bold text-heading border-b hairline-divider pb-3">قائمة الأرباح والخسائر</h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-body">إجمالي الإيرادات</span><span className="font-mono font-bold text-heading">{income.totalRevenue.toFixed(currency.minorUnits)}</span></div>
                <div className="flex justify-between"><span className="text-body">تكلفة البضاعة المباعة</span><span className="font-mono text-heading">{income.totalCogs.toFixed(currency.minorUnits)}</span></div>
                <div className="flex justify-between border-t hairline-divider pt-2"><span className="font-semibold text-heading">مجمل الربح</span><span className="font-mono font-bold text-accent">{income.grossProfit.toFixed(currency.minorUnits)}</span></div>
                <div className="flex justify-between"><span className="text-body">المصروفات التشغيلية والإدارية</span><span className="font-mono text-heading">{income.totalOperatingExpenses.toFixed(currency.minorUnits)}</span></div>
                <div className="flex justify-between border-t-2 border-gold-soft pt-2.5 text-sm font-bold text-heading">
                  <span>صافي الربح / الخسارة</span>
                  <MoneyText amount={income.netProfit} symbol={currency.symbol} minorUnits={currency.minorUnits} numeralStyle={preferences.numeralStyle} symbolClassName="text-xs text-accent" />
                </div>
              </div>
            </section>

            <section className="surface-royal rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between border-b hairline-divider pb-3">
                <h3 className="text-base font-bold text-heading">الميزانية العمومية</h3>
                <span className={`text-[11px] font-semibold ${balanceSheet.isBalanced ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                  {balanceSheet.isBalanced ? 'متوازنة تماماً' : 'تحتاج مراجعة'}
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-body">إجمالي الأصول</span><span className="font-mono font-bold text-heading">{balanceSheet.totalAssets.toFixed(currency.minorUnits)}</span></div>
                <div className="flex justify-between"><span className="text-body">إجمالي الخصوم والالتزامات</span><span className="font-mono text-heading">{balanceSheet.totalLiabilities.toFixed(currency.minorUnits)}</span></div>
                <div className="flex justify-between"><span className="text-body">حقوق الملكية (شاملة صافي الفترة)</span><span className="font-mono text-heading">{balanceSheet.totalEquityWithNetIncome.toFixed(currency.minorUnits)}</span></div>
                <div className="flex justify-between border-t-2 border-gold-soft pt-2.5 text-sm font-bold text-heading">
                  <span>الخصوم وحقوق الملكية</span>
                  <MoneyText amount={balanceSheet.totalLiabilitiesAndEquity} symbol={currency.symbol} minorUnits={currency.minorUnits} numeralStyle={preferences.numeralStyle} symbolClassName="text-xs text-accent" />
                </div>
              </div>
            </section>
          </div>

          <section className="surface-royal rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b hairline-divider">
              <h3 className="text-sm font-bold text-heading">ميزان المراجعة</h3>
              <span className="font-mono text-xs text-accent">
                مدين {trialBalance.totalDebit.toFixed(currency.minorUnits)} · دائن {trialBalance.totalCredit.toFixed(currency.minorUnits)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-xs">
                <thead className="bg-surface-subtle text-subtle">
                  <tr>
                    <th className="py-2.5 px-4 text-right">الرمز</th>
                    <th className="py-2.5 px-4 text-right">الحساب</th>
                    <th className="py-2.5 px-4 text-left">رصيد مدين</th>
                    <th className="py-2.5 px-4 text-left">رصيد دائن</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-divider">
                  {trialBalance.rows.map((row) => (
                    <tr key={row.accountId}>
                      <td className="py-2 px-4 font-mono text-accent">{row.code}</td>
                      <td className="py-2 px-4 text-heading">{row.name}</td>
                      <td className="py-2 px-4 text-left font-mono text-heading">{row.debitBalance.toFixed(currency.minorUnits)}</td>
                      <td className="py-2 px-4 text-left font-mono text-heading">{row.creditBalance.toFixed(currency.minorUnits)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'closing' && (
        <section className="surface-royal rounded-2xl p-6 space-y-4 max-w-2xl">
          <h2 className="text-lg font-bold text-heading">إقفال الحسابات الختامية</h2>
          <p className="text-xs sm:text-sm leading-relaxed text-body">
            يُنشئ النظام قيد إقفال متوازناً يصفّر أرصدة حسابات الإيرادات والمصروفات الحالية ويرحّل صافي الربح أو الخسارة تلقائياً إلى حساب «الأرباح المبقاة ونتائج الفترات (3201)» دون حذف أي قيود سابقة.
          </p>
          <div className="rounded-xl border hairline-divider bg-surface-subtle p-4 flex items-center justify-between text-sm">
            <span className="text-body">صافي الفترة القابل للترحيل:</span>
            <MoneyText
              amount={income.netProfit}
              symbol={currency.symbol}
              minorUnits={currency.minorUnits}
              numeralStyle={preferences.numeralStyle}
              symbolClassName="text-xs font-semibold text-accent"
            />
          </div>
          <button
            type="button"
            disabled={busy || (income.totalRevenue === 0 && income.totalExpenses === 0)}
            onClick={() => setClosingOpen(true)}
            className="surface-gold-cta min-h-[44px] rounded-xl px-6 text-xs sm:text-sm cursor-pointer disabled:opacity-45"
          >
            تنفيذ قيد الإقفال الختامي
          </button>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(reverseTarget)}
        title="تأكيد إنشاء قيد عكسي"
        description={`سيتم إنشاء قيد عكسي موثق يعكس أثر القيد ${reverseTarget?.entryNumber} بالكامل على جميع الحسابات دون حذف السجل الأصلي.`}
        confirmLabel="نعم، عكس القيد"
        danger
        busy={busy}
        onConfirm={() => void handleConfirmReverse()}
        onCancel={() => setReverseTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteAccTarget)}
        title="حذف حساب غير مستخدم"
        description={`هل تريد حذف الحساب «${deleteAccTarget?.name}» (${deleteAccTarget?.code}) من دليل الحسابات؟`}
        confirmLabel="حذف الحساب"
        danger
        busy={busy}
        onConfirm={() => void handleConfirmDeleteAccount()}
        onCancel={() => setDeleteAccTarget(null)}
      />

      <ConfirmDialog
        open={closingOpen}
        title="تأكيد إقفال الحسابات الختامية"
        description={`سيتم تصفير حسابات الإيرادات والمصروفات وترحيل صافي ${income.netProfit.toFixed(currency.minorUnits)} ${currency.symbol} إلى الأرباح المبقاة. هل أنت متأكد؟`}
        confirmLabel="تأكيد الإقفال"
        busy={busy}
        onConfirm={() => void handleConfirmClosing()}
        onCancel={() => setClosingOpen(false)}
      />
    </div>
  );
}
