import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeftRight,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FileText,
  HandCoins,
  LayoutTemplate,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { CURRENCIES, INVOICE_TEMPLATES } from '../data/reference';
import {
  DOCUMENT_TYPE_META,
  SYSTEM_ACCOUNT_IDS,
  computeContactStatement,
  makeSafeId,
} from '../lib/erpEngine';
import { exportRowsToExcel } from '../lib/exportUtils';
import {
  deleteDraftDocument,
  issueCommercialDocument,
  postVoucher,
  updateCompanyProfile,
} from '../services/erpStore';
import type {
  CommercialDocumentRecord,
  DocumentLine,
  DocumentType,
  ErpWorkspaceData,
  PageId,
  WorkspacePreferences,
} from '../types/erp';
import { DocumentComposer } from '../components/DocumentComposer';
import { PrintableDocumentModal } from '../components/PrintableDocumentModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MoneyText } from '../components/MoneyText';
import { AccountingPage } from './AccountingPage';

interface InvoicesPageProps {
  user: User;
  workspace: ErpWorkspaceData;
  preferences: WorkspacePreferences;
  onNavigate: (page: PageId) => void;
  onRefresh: () => Promise<void>;
}

type HubSection = 'documents' | 'ledger' | 'statements' | 'templates';

const STATUS_META: Record<CommercialDocumentRecord['status'], { label: string; cls: string }> = {
  draft: { label: 'مسودة', cls: 'bg-slate-500/20 text-body' },
  issued: { label: 'صادرة', cls: 'bg-blue-500/15 text-blue-600 dark:text-blue-300' },
  partial: { label: 'مدفوعة جزئياً', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  paid: { label: 'مدفوعة بالكامل', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  converted: { label: 'تم تحويلها', cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' },
  cancelled: { label: 'ملغاة', cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300' },
};

export function InvoicesPage({
  user,
  workspace,
  preferences,
  onRefresh,
}: InvoicesPageProps) {
  const company = workspace.company!;
  const currency = CURRENCIES.find((c) => c.code === company.currencyCode) ?? CURRENCIES[0];

  const [hubSection, setHubSection] = useState<HubSection>('documents');
  const [docTypeFilter, setDocTypeFilter] = useState<DocumentType | 'all'>('all');
  const [search, setSearch] = useState('');
  const [composerState, setComposerState] = useState<{
    open: boolean;
    initialDocType?: DocumentType;
    initialContactId?: string;
    initialLines?: DocumentLine[];
    convertedFromDocId?: string;
  }>({ open: false });
  const [previewDoc, setPreviewDoc] = useState<CommercialDocumentRecord | null>(null);
  const [payDoc, setPayDoc] = useState<CommercialDocumentRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payTreasuryId, setPayTreasuryId] = useState<string>(SYSTEM_ACCOUNT_IDS.cash);
  const [payToken, setPayToken] = useState(() => makeSafeId('pay'));
  const [deleteDraftTarget, setDeleteDraftTarget] = useState<CommercialDocumentRecord | null>(null);
  const [statementContactId, setStatementContactId] = useState(workspace.contacts[0]?.id || '');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cashAccounts = useMemo(() => workspace.accounts.filter((a) => a.isCashOrBank), [workspace.accounts]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.documents.filter((d) => {
      if (docTypeFilter !== 'all' && d.docType !== docTypeFilter) return false;
      if (!q) return true;
      return (
        d.docNumber.toLowerCase().includes(q) ||
        (d.contactName || '').toLowerCase().includes(q) ||
        DOCUMENT_TYPE_META[d.docType].label.toLowerCase().includes(q)
      );
    });
  }, [workspace.documents, docTypeFilter, search]);

  const kpis = useMemo(() => {
    let sales = 0;
    let purchases = 0;
    let receivables = 0;
    let payables = 0;
    for (const d of workspace.documents) {
      if (d.status === 'draft' || d.status === 'cancelled') continue;
      if (d.docType === 'sales_invoice') {
        sales += d.totalAmount;
        receivables += d.remainingAmount;
      } else if (d.docType === 'purchase_invoice') {
        purchases += d.totalAmount;
        payables += d.remainingAmount;
      }
    }
    return { sales, purchases, receivables, payables };
  }, [workspace.documents]);

  const selectedStatementContact = workspace.contacts.find((c) => c.id === statementContactId);
  const statement = useMemo(() => {
    if (!selectedStatementContact) return null;
    return computeContactStatement({
      contactId: selectedStatementContact.id,
      contactType: selectedStatementContact.type,
      openingBalance: selectedStatementContact.openingBalance,
      documents: workspace.documents,
      vouchers: workspace.vouchers,
    });
  }, [selectedStatementContact, workspace.documents, workspace.vouchers]);

  const handleSubmitDocument = async (payload: {
    docType: DocumentType;
    date: string;
    dueDate: string;
    contactId: string;
    contactName: string;
    contactTaxId: string;
    taxRate: number;
    extraDiscount: number;
    paidNow: number;
    treasuryAccountId: string;
    paymentMethod: string;
    templateId: string;
    notes: string;
    terms: string;
    lines: DocumentLine[];
    saveAsDraft: boolean;
    convertedFromDocId?: string;
    idempotencyToken: string;
  }) => {
    setError(null);
    setNotice(null);
    const res = await issueCommercialDocument({
      user,
      companyId: company.id,
      ...payload,
      currencyCode: company.currencyCode,
      accounts: workspace.accounts,
    });
    await onRefresh();
    setNotice(
      res.duplicate
        ? 'تم منع التكرار: هذا المستند مسجّل مسبقاً.'
        : payload.saveAsDraft
          ? `تم حفظ المسودة رقم ${res.docNumber}.`
          : `تم إصدار ${DOCUMENT_TYPE_META[payload.docType].label} رقم ${res.docNumber} وترحيل أثرها المحاسبي والمخزني تلقائياً.`,
    );
  };

  const handleRecordPayment = async () => {
    if (!payDoc) return;
    const amount = Number(payAmount) || 0;
    if (amount <= 0 || amount > payDoc.remainingAmount + 0.01) {
      setError('أدخل مبلغاً صحيحاً لا يتجاوز المتبقي.');
      return;
    }
    const isReceipt = payDoc.docType === 'sales_invoice' || payDoc.docType === 'debit_note';
    const treasury = workspace.accounts.find((a) => a.id === payTreasuryId) || cashAccounts[0];
    const counter = workspace.accounts.find(
      (a) => a.id === (isReceipt ? SYSTEM_ACCOUNT_IDS.receivables : SYSTEM_ACCOUNT_IDS.payables),
    );
    if (!treasury || !counter) {
      setError('تعذر العثور على الحسابات المرتبطة.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await postVoucher({
        user,
        companyId: company.id,
        voucherType: isReceipt ? 'receipt' : 'payment',
        date: new Date().toISOString().slice(0, 10),
        amount,
        currencyCode: company.currencyCode,
        paymentMethod: 'سداد مرتبط بمستند',
        treasuryAccount: treasury,
        counterAccount: counter,
        contactId: payDoc.contactId,
        contactName: payDoc.contactName,
        linkedDocId: payDoc.id,
        linkedDocNumber: payDoc.docNumber,
        memo: `${isReceipt ? 'تحصيل' : 'سداد'} ${payDoc.docNumber}`,
        idempotencyToken: payToken,
      });
      setPayDoc(null);
      setPayAmount('');
      setPayToken(makeSafeId('pay'));
      await onRefresh();
      setNotice(`تم تسجيل السداد وإنشاء السند والقيد المحاسبي للمستند ${payDoc.docNumber}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدفعة.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    if (!deleteDraftTarget) return;
    setBusy(true);
    try {
      await deleteDraftDocument(company.id, deleteDraftTarget.id);
      setDeleteDraftTarget(null);
      await onRefresh();
      setNotice('تم حذف المسودة بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المسودة.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDefaultTemplate = async (templateId: string) => {
    setBusy(true);
    try {
      await updateCompanyProfile(company.id, { defaultTemplateId: templateId });
      await onRefresh();
      setNotice('تم اعتماد القالب الافتراضي لجميع الفواتير والمستندات الجديدة.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 anim-page-enter">
      {/* Prominent Unified Hub Header: «الفواتير والمحاسبة المتكاملة» */}
      <section className="surface-royal rounded-2xl border-gold-soft p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-heading">
              الفواتير والمحاسبة المتكاملة
            </h1>
            <p className="text-xs sm:text-sm text-subtle">
              مركز واحد يجمع كامل دورة الفواتير والمستندات (Fawater.net) مع مدونة الحسابات والقيود والأرصدة في قاعدة بيانات موحّدة تمنع التكرار.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setComposerState({ open: true, initialDocType: 'sales_invoice' })}
            className="surface-gold-cta inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إصدار فاتورة أو مستند</span>
          </button>
        </div>

        <div className="segment-track flex items-center gap-1 rounded-xl p-1 overflow-x-auto">
          {(
            [
              { id: 'documents', label: 'الفواتير والمستندات', icon: FileText },
              { id: 'ledger', label: 'مدونة الحسابات والقيود', icon: BookOpenCheck },
              { id: 'statements', label: 'كشوف حساب العملاء والموردين', icon: ArrowLeftRight },
              { id: 'templates', label: 'تخصيص القوالب', icon: LayoutTemplate },
            ] as const
          ).map((sec) => {
            const Icon = sec.icon;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setHubSection(sec.id)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                  hubSection === sec.id ? 'segment-active' : 'segment-idle'
                }`}
              >
                <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </div>
      </section>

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

      {hubSection === 'documents' && (
        <div className="space-y-5">
          {/* Quick Document Create Shortcuts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {(Object.values(DOCUMENT_TYPE_META)).map((meta) => (
              <button
                key={meta.id}
                type="button"
                onClick={() => setComposerState({ open: true, initialDocType: meta.id })}
                className="surface-royal-interactive rounded-xl px-3 py-2.5 text-center text-[11px] font-semibold text-heading cursor-pointer"
              >
                + {meta.shortLabel}
              </button>
            ))}
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { label: 'إجمالي المبيعات المعتمدة', value: kpis.sales },
              { label: 'مستحقات قيد التحصيل (لك)', value: kpis.receivables },
              { label: 'إجمالي المشتريات المعتمدة', value: kpis.purchases },
              { label: 'التزامات قيد السداد (عليك)', value: kpis.payables },
            ].map((card) => (
              <div key={card.label} className="surface-royal rounded-2xl p-4">
                <p className="text-xs text-subtle">{card.label}</p>
                <p className="mt-1.5 text-xl font-bold text-heading">
                  <MoneyText
                    amount={card.value}
                    symbol={currency.symbol}
                    minorUnits={currency.minorUnits}
                    numeralStyle={preferences.numeralStyle}
                    symbolClassName="text-xs font-semibold text-accent"
                  />
                </p>
              </div>
            ))}
          </div>

          {/* Filter & Table */}
          <section className="surface-royal rounded-2xl overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b hairline-divider">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="تصفية حسب نوع المستند"
                  value={docTypeFilter}
                  onChange={(e) => setDocTypeFilter(e.target.value as DocumentType | 'all')}
                  className="select-rtl min-h-[38px] rounded-xl text-xs"
                >
                  <option value="all">جميع أنواع المستندات ({workspace.documents.length})</option>
                  {Object.values(DOCUMENT_TYPE_META).map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" aria-hidden="true" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ابحث بالرقم أو الجهة..."
                    className="field-control min-h-[38px] w-48 sm:w-60 rounded-xl pr-8 pl-3 text-xs"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  exportRowsToExcel(
                    'سجل-الفواتير-والمستندات.xlsx',
                    'المستندات',
                    filteredDocs.map((d) => ({
                      الرقم: d.docNumber,
                      النوع: DOCUMENT_TYPE_META[d.docType].label,
                      التاريخ: d.date,
                      الجهة: d.contactName || '',
                      الإجمالي: d.totalAmount,
                      المدفوع: d.paidAmount,
                      المتبقي: d.remainingAmount,
                      الحالة: STATUS_META[d.status].label,
                    })),
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border hairline-divider bg-surface-subtle px-3.5 text-xs font-semibold text-heading cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>تصدير Excel</span>
              </button>
            </div>

            {filteredDocs.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <FileText className="mx-auto h-7 w-7 text-accent" aria-hidden="true" />
                <p className="text-sm font-bold text-heading">لا توجد مستندات مطابقة بعد</p>
                <p className="text-xs text-subtle">ابدأ بإصدار أول فاتورة أو عرض سعر ليتم ربطها تلقائياً بالقيود والمخزون والعميل.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-xs">
                  <thead className="bg-surface-subtle text-subtle">
                    <tr>
                      <th className="py-2.5 px-4 text-right">الرقم</th>
                      <th className="py-2.5 px-4 text-right">النوع</th>
                      <th className="py-2.5 px-4 text-right">الجهة</th>
                      <th className="py-2.5 px-4 text-right">التاريخ</th>
                      <th className="py-2.5 px-4 text-left">الإجمالي</th>
                      <th className="py-2.5 px-4 text-left">المتبقي</th>
                      <th className="py-2.5 px-4 text-center">الحالة</th>
                      <th className="py-2.5 px-4 text-center">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y hairline-divider">
                    {filteredDocs.map((d) => {
                      const canPay =
                        (d.docType === 'sales_invoice' || d.docType === 'purchase_invoice') &&
                        d.status !== 'draft' &&
                        d.status !== 'cancelled' &&
                        d.remainingAmount > 0.01;
                      const canConvert =
                        (d.docType === 'quote' || d.docType === 'sales_order' || d.docType === 'purchase_order') &&
                        d.status !== 'converted';
                      return (
                        <tr key={d.id} className="hover:bg-surface-subtle/50">
                          <td className="py-3 px-4 font-mono font-bold text-accent">{d.docNumber}</td>
                          <td className="py-3 px-4 text-heading">{DOCUMENT_TYPE_META[d.docType].shortLabel}</td>
                          <td className="py-3 px-4 text-body">{d.contactName || 'نقدي'}</td>
                          <td className="py-3 px-4 font-mono text-subtle">{d.date}</td>
                          <td className="py-3 px-4 text-left font-mono font-semibold text-heading">{d.totalAmount.toFixed(currency.minorUnits)}</td>
                          <td className="py-3 px-4 text-left font-mono text-body">{d.remainingAmount.toFixed(currency.minorUnits)}</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${STATUS_META[d.status].cls}`}>
                              {STATUS_META[d.status].label}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPreviewDoc(d)}
                                title="معاينة / طباعة / PDF / صورة"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border hairline-divider bg-surface-subtle text-heading hover:border-gold-soft cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                              </button>
                              {canPay && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPayDoc(d);
                                    setPayAmount(String(d.remainingAmount));
                                    setPayToken(makeSafeId('pay'));
                                  }}
                                  title="تسجيل سداد / تحصيل"
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-gold-soft bg-surface-subtle px-2.5 text-[11px] font-semibold text-heading cursor-pointer"
                                >
                                  <HandCoins className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                                  <span>سداد</span>
                                </button>
                              )}
                              {canConvert && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setComposerState({
                                      open: true,
                                      initialDocType: d.docType === 'purchase_order' ? 'purchase_invoice' : 'sales_invoice',
                                      initialContactId: d.contactId || '',
                                      initialLines: d.lines,
                                      convertedFromDocId: d.id,
                                    })
                                  }
                                  className="inline-flex h-8 items-center rounded-lg border hairline-divider bg-surface-subtle px-2 text-[11px] font-semibold text-accent cursor-pointer"
                                >
                                  تحويل لفاتورة
                                </button>
                              )}
                              {d.status === 'draft' && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteDraftTarget(d)}
                                  title="حذف المسودة"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {hubSection === 'ledger' && (
        <AccountingPage
          user={user}
          workspace={workspace}
          preferences={preferences}
          onRefresh={onRefresh}
          embedded
        />
      )}

      {hubSection === 'statements' && (
        <section className="surface-royal rounded-2xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b hairline-divider pb-4">
            <div>
              <h2 className="text-base font-bold text-heading">كشف حساب العملاء والموردين</h2>
              <p className="text-xs text-subtle">تتبع الفواتير والإشعارات والسندات مع الرصيد التراكمي المباشر.</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={statementContactId}
                onChange={(e) => setStatementContactId(e.target.value)}
                className="select-rtl min-h-[40px] rounded-xl text-xs"
              >
                <option value="">اختر عميلاً أو مورداً...</option>
                {workspace.contacts.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {statement && selectedStatementContact && (
                <button
                  type="button"
                  onClick={() =>
                    exportRowsToExcel(
                      `كشف-حساب-${selectedStatementContact.name}.xlsx`,
                      'كشف الحساب',
                      statement.rows.map((r) => ({
                        التاريخ: r.date,
                        المرجع: r.refNumber,
                        البيان: r.description,
                        مدين: r.debit,
                        دائن: r.credit,
                        الرصيد: r.runningBalance,
                      })),
                    )
                  }
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border hairline-divider bg-surface-subtle px-3 text-xs font-semibold text-heading cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Excel</span>
                </button>
              )}
            </div>
          </div>

          {!selectedStatementContact || !statement ? (
            <p className="py-8 text-center text-xs text-subtle">
              أضف عميلاً أو مورداً من صفحة «العملاء والموردون» ثم اختره لعرض كشف حسابه الكامل.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-surface-subtle p-3.5"><span className="text-subtle">الرصيد الافتتاحي:</span> <strong className="font-mono text-heading mr-1">{selectedStatementContact.openingBalance.toFixed(currency.minorUnits)}</strong></div>
                <div className="rounded-xl bg-surface-subtle p-3.5"><span className="text-subtle">إجمالي الحركات (مدين / دائن):</span> <strong className="font-mono text-heading mr-1">{statement.totalDebit.toFixed(currency.minorUnits)} / {statement.totalCredit.toFixed(currency.minorUnits)}</strong></div>
                <div className="rounded-xl border border-gold-soft bg-surface-subtle p-3.5"><span className="text-subtle">الرصيد الختامي:</span> <strong className="font-mono text-accent mr-1">{statement.closingBalance.toFixed(currency.minorUnits)} {currency.symbol}</strong></div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-xs">
                  <thead className="bg-surface-subtle text-subtle">
                    <tr>
                      <th className="py-2.5 px-3 text-right">التاريخ</th>
                      <th className="py-2.5 px-3 text-right">المرجع</th>
                      <th className="py-2.5 px-3 text-right">البيان</th>
                      <th className="py-2.5 px-3 text-left">مدين</th>
                      <th className="py-2.5 px-3 text-left">دائن</th>
                      <th className="py-2.5 px-3 text-left">الرصيد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y hairline-divider">
                    {statement.rows.length === 0 ? (
                      <tr><td colSpan={6} className="py-6 text-center text-subtle">لا توجد حركات مسجلة لهذا الحساب بعد.</td></tr>
                    ) : (
                      statement.rows.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2 px-3 font-mono text-subtle">{r.date}</td>
                          <td className="py-2 px-3 font-mono text-accent">{r.refNumber}</td>
                          <td className="py-2 px-3 text-heading">{r.description}</td>
                          <td className="py-2 px-3 text-left font-mono">{r.debit.toFixed(currency.minorUnits)}</td>
                          <td className="py-2 px-3 text-left font-mono">{r.credit.toFixed(currency.minorUnits)}</td>
                          <td className="py-2 px-3 text-left font-mono font-bold text-heading">{r.runningBalance.toFixed(currency.minorUnits)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {hubSection === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {INVOICE_TEMPLATES.map((tpl) => {
            const isDefault = (company.defaultTemplateId || INVOICE_TEMPLATES[0].id) === tpl.id;
            return (
              <div key={tpl.id} className={`surface-royal rounded-2xl p-5 space-y-3 border ${isDefault ? 'border-gold-soft' : 'hairline-divider'}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-heading">{tpl.name}</h3>
                  <span className="h-3 w-10 rounded-full" style={{ backgroundColor: tpl.accentHex }} aria-hidden="true" />
                </div>
                <p className="text-xs leading-relaxed text-body">{tpl.description}</p>
                <p className="text-[11px] text-subtle">{tpl.paper}</p>
                <button
                  type="button"
                  disabled={busy || isDefault}
                  onClick={() => void handleSaveDefaultTemplate(tpl.id)}
                  className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold cursor-pointer ${isDefault ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'surface-gold-cta'}`}
                >
                  {isDefault ? 'القالب الافتراضي المعتمد' : 'اعتماد كقالب افتراضي'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {composerState.open && (
        <DocumentComposer
          open={composerState.open}
          initialDocType={composerState.initialDocType}
          initialContactId={composerState.initialContactId}
          initialLines={composerState.initialLines}
          convertedFromDocId={composerState.convertedFromDocId}
          company={company}
          accounts={workspace.accounts}
          contacts={workspace.contacts}
          products={workspace.products}
          numeralStyle={preferences.numeralStyle}
          onClose={() => setComposerState({ open: false })}
          onSubmit={handleSubmitDocument}
        />
      )}

      <PrintableDocumentModal
        doc={previewDoc}
        company={company}
        numeralStyle={preferences.numeralStyle}
        onClose={() => setPreviewDoc(null)}
      />

      {/* Quick Record Payment Modal */}
      {payDoc && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setPayDoc(null)}
        >
          <div className="w-full max-w-md surface-royal rounded-2xl border-gold-soft p-6 space-y-4 anim-modal-in" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold text-heading">
              تسجيل دفعة للمستند {payDoc.docNumber}
            </h3>
            <p className="text-xs text-subtle">المتبقي للسداد: {payDoc.remainingAmount.toFixed(currency.minorUnits)} {currency.symbol}</p>
            <div className="space-y-1">
              <label htmlFor="qp-amount" className="text-xs text-body">المبلغ</label>
              <input id="qp-amount" dir="ltr" type="number" step="any" min="0.01" max={payDoc.remainingAmount} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
            <div className="space-y-1">
              <label htmlFor="qp-acc" className="text-xs text-body">الصندوق / البنك</label>
              <select id="qp-acc" value={payTreasuryId} onChange={(e) => setPayTreasuryId(e.target.value)} className="select-rtl min-h-[42px] w-full rounded-xl text-xs">
                {cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayDoc(null)} className="min-h-[40px] rounded-xl border hairline-divider bg-surface-subtle px-4 text-xs font-semibold text-heading cursor-pointer">إلغاء</button>
              <button type="button" disabled={busy} onClick={() => void handleRecordPayment()} className="surface-gold-cta min-h-[40px] rounded-xl px-5 text-xs cursor-pointer disabled:opacity-50">ترحيل السند والقيد</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteDraftTarget)}
        title="حذف مسودة مستند"
        description={`هل تريد حذف المسودة ${deleteDraftTarget?.docNumber}؟ (لا يمكن حذف الفواتير المرحلة — تُعالج بإشعار دائن/مدين أو قيد عكسي).`}
        confirmLabel="حذف المسودة"
        danger
        busy={busy}
        onConfirm={() => void handleConfirmDeleteDraft()}
        onCancel={() => setDeleteDraftTarget(null)}
      />
    </div>
  );
}
