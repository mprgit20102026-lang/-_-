import { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { CURRENCIES, INVOICE_TEMPLATES } from '../data/reference';
import { DOCUMENT_TYPE_META, SYSTEM_ACCOUNT_IDS, computeDocumentTotals, makeSafeId } from '../lib/erpEngine';
import type {
  AccountRecord,
  CompanyRecord,
  ContactRecord,
  DocumentLine,
  DocumentType,
  NumeralStyle,
  ProductRecord,
} from '../types/erp';
import { MoneyText } from './MoneyText';

interface DocumentComposerProps {
  open: boolean;
  initialDocType?: DocumentType;
  initialContactId?: string;
  initialLines?: DocumentLine[];
  convertedFromDocId?: string;
  company: CompanyRecord;
  accounts: AccountRecord[];
  contacts: ContactRecord[];
  products: ProductRecord[];
  numeralStyle: NumeralStyle;
  onClose: () => void;
  onSubmit: (payload: {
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
  }) => Promise<void>;
}

function emptyLine(): DocumentLine {
  return {
    id: makeSafeId('ln'),
    description: '',
    unit: 'قطعة',
    qty: 1,
    unitPrice: 0,
    unitCost: 0,
    discount: 0,
    lineTotal: 0,
    trackInventory: false,
  };
}

export function DocumentComposer({
  open,
  initialDocType = 'sales_invoice',
  initialContactId = '',
  initialLines,
  convertedFromDocId,
  company,
  accounts,
  contacts,
  products,
  numeralStyle,
  onClose,
  onSubmit,
}: DocumentComposerProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [idempotencyToken] = useState(() => makeSafeId('req'));
  const [docType, setDocType] = useState<DocumentType>(initialDocType);
  const [date, setDate] = useState(today);
  const [dueDate, setDueDate] = useState(today);
  const [contactId, setContactId] = useState(initialContactId);
  const [manualContactName, setManualContactName] = useState('');
  const [taxRate, setTaxRate] = useState(String(company.taxRate ?? 15));
  const [extraDiscount, setExtraDiscount] = useState('0');
  const [paidNow, setPaidNow] = useState('0');
  const [treasuryAccountId, setTreasuryAccountId] = useState<string>(SYSTEM_ACCOUNT_IDS.cash);
  const [paymentMethod, setPaymentMethod] = useState('نقدي');
  const [templateId, setTemplateId] = useState(company.defaultTemplateId || INVOICE_TEMPLATES[0].id);
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('');
  const [lines, setLines] = useState<DocumentLine[]>(
    initialLines && initialLines.length > 0 ? initialLines : [emptyLine()],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currency = CURRENCIES.find((c) => c.code === company.currencyCode) ?? CURRENCIES[0];
  const meta = DOCUMENT_TYPE_META[docType];
  const cashAccounts = useMemo(() => accounts.filter((a) => a.isCashOrBank), [accounts]);
  const totals = useMemo(
    () => computeDocumentTotals(lines, Number(taxRate) || 0, Number(extraDiscount) || 0),
    [lines, taxRate, extraDiscount],
  );

  if (!open) return null;

  const selectedContact = contacts.find((c) => c.id === contactId);

  const updateLine = (id: string, patch: Partial<DocumentLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const applyProduct = (lineId: string, productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) {
      updateLine(lineId, { productId: undefined, trackInventory: false });
      return;
    }
    const isPurchase = docType === 'purchase_invoice' || docType === 'purchase_order' || docType === 'debit_note';
    updateLine(lineId, {
      productId: product.id,
      description: product.name,
      unit: product.unit,
      unitPrice: isPurchase ? product.costPrice : product.salePrice,
      unitCost: product.costPrice,
      trackInventory: product.trackInventory,
    });
  };

  const handleAction = async (saveAsDraft: boolean) => {
    const validLines = totals.lines.filter((l) => l.description.trim().length > 0 && l.qty > 0);
    if (validLines.length === 0) {
      setError('أضف بنداً واحداً على الأقل مع وصف وكمية أكبر من صفر.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        docType,
        date,
        dueDate: dueDate || date,
        contactId: selectedContact?.id || '',
        contactName: selectedContact?.name || manualContactName.trim(),
        contactTaxId: selectedContact?.taxId || '',
        taxRate: Math.max(0, Math.min(100, Number(taxRate) || 0)),
        extraDiscount: Math.max(0, Number(extraDiscount) || 0),
        paidNow: saveAsDraft ? 0 : Math.max(0, Number(paidNow) || 0),
        treasuryAccountId,
        paymentMethod,
        templateId,
        notes,
        terms,
        lines: validLines,
        saveAsDraft,
        convertedFromDocId,
        idempotencyToken,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المستند. يرجى المحاولة مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 p-2 sm:p-5 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="إصدار مستند جديد"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl surface-royal rounded-2xl border-gold-soft overflow-hidden my-auto anim-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b hairline-divider px-5 py-4 bg-surface-subtle">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-heading">إصدار مستند تجاري أو محاسبي</h2>
            <p className="text-xs text-subtle">{meta.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المحرر"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-subtle hover:bg-surface cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[76svh] overflow-y-auto p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="cmp-type" className="text-xs font-medium text-body">نوع المستند</label>
              <select
                id="cmp-type"
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
                className="select-rtl min-h-[42px] w-full rounded-xl text-xs sm:text-sm"
              >
                {Object.values(DOCUMENT_TYPE_META).map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="cmp-date" className="text-xs font-medium text-body">التاريخ</label>
              <input id="cmp-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3 text-xs sm:text-sm" />
            </div>
            <div className="space-y-1">
              <label htmlFor="cmp-due" className="text-xs font-medium text-body">تاريخ الاستحقاق</label>
              <input id="cmp-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3 text-xs sm:text-sm" />
            </div>
            <div className="space-y-1">
              <label htmlFor="cmp-tpl" className="text-xs font-medium text-body">قالب الطباعة</label>
              <select id="cmp-tpl" value={templateId} onChange={(e) => setTemplateId(e.target.value)} className="select-rtl min-h-[42px] w-full rounded-xl text-xs sm:text-sm">
                {INVOICE_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="cmp-contact" className="text-xs font-medium text-body">العميل / المورد المسجّل</label>
              <select id="cmp-contact" value={contactId} onChange={(e) => setContactId(e.target.value)} className="select-rtl min-h-[42px] w-full rounded-xl text-xs sm:text-sm">
                <option value="">— اختياري / إدخال يدوي —</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type === 'customer' ? 'عميل' : c.type === 'supplier' ? 'مورد' : 'عميل ومورد'})
                  </option>
                ))}
              </select>
            </div>
            {!contactId && (
              <div className="space-y-1">
                <label htmlFor="cmp-cname" className="text-xs font-medium text-body">اسم الجهة (يدوي)</label>
                <input id="cmp-cname" maxLength={120} value={manualContactName} onChange={(e) => setManualContactName(e.target.value)} placeholder="عميل نقدي" className="field-control min-h-[42px] w-full rounded-xl px-3 text-xs sm:text-sm" />
              </div>
            )}
            <div className="space-y-1">
              <label htmlFor="cmp-tax" className="text-xs font-medium text-body">نسبة الضريبة (%)</label>
              <input id="cmp-tax" dir="ltr" type="number" min="0" max="100" step="0.5" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3 text-right text-xs font-mono" />
            </div>
          </div>

          {/* Document Line Items */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-heading">البنود والأصناف</h3>
              <button
                type="button"
                onClick={() => setLines((prev) => [...prev, emptyLine()])}
                disabled={lines.length >= 50}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border hairline-divider bg-surface-subtle px-3 text-xs font-semibold text-heading hover:border-gold-soft cursor-pointer disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>إضافة بند</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border hairline-divider">
              <table className="w-full min-w-[740px] text-xs">
                <thead className="bg-surface-subtle text-subtle">
                  <tr>
                    <th className="py-2.5 px-2 text-right font-semibold w-40">صنف من المخزون</th>
                    <th className="py-2.5 px-2 text-right font-semibold">الوصف</th>
                    <th className="py-2.5 px-2 text-center font-semibold w-20">الكمية</th>
                    <th className="py-2.5 px-2 text-center font-semibold w-24">السعر</th>
                    <th className="py-2.5 px-2 text-center font-semibold w-24">الخصم</th>
                    <th className="py-2.5 px-2 text-left font-semibold w-24">الإجمالي</th>
                    <th className="py-2.5 px-2 text-center font-semibold w-12">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-divider">
                  {lines.map((line, i) => {
                    const computed = totals.lines[i];
                    return (
                      <tr key={line.id}>
                        <td className="p-2">
                          <select
                            value={line.productId || ''}
                            onChange={(e) => applyProduct(line.id, e.target.value)}
                            className="select-rtl min-h-[38px] w-full rounded-lg text-[11px]"
                            aria-label={`اختر صنفاً للبند ${i + 1}`}
                          >
                            <option value="">خدمة / بند حر</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.stockQty})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <input
                            value={line.description}
                            onChange={(e) => updateLine(line.id, { description: e.target.value })}
                            placeholder="وصف البند أو الخدمة"
                            className="field-control min-h-[38px] w-full rounded-lg px-2.5 text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            dir="ltr"
                            type="number"
                            min="0"
                            step="any"
                            value={line.qty}
                            onChange={(e) => updateLine(line.id, { qty: Number(e.target.value) || 0 })}
                            className="field-control min-h-[38px] w-full rounded-lg px-2 text-right font-mono text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            dir="ltr"
                            type="number"
                            min="0"
                            step="any"
                            value={line.unitPrice}
                            onChange={(e) => updateLine(line.id, { unitPrice: Number(e.target.value) || 0 })}
                            className="field-control min-h-[38px] w-full rounded-lg px-2 text-right font-mono text-xs"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            dir="ltr"
                            type="number"
                            min="0"
                            step="any"
                            value={line.discount}
                            onChange={(e) => updateLine(line.id, { discount: Number(e.target.value) || 0 })}
                            className="field-control min-h-[38px] w-full rounded-lg px-2 text-right font-mono text-xs"
                          />
                        </td>
                        <td className="p-2 text-left font-mono font-semibold text-heading">
                          {(computed?.lineTotal || 0).toFixed(currency.minorUnits)}
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            disabled={lines.length <= 1}
                            onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                            aria-label="حذف البند"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-subtle hover:bg-surface-subtle disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment & Totals */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 border-t hairline-divider pt-4">
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {meta.postsAccounting && (
                <>
                  <div className="space-y-1">
                    <label htmlFor="cmp-paid" className="text-xs font-medium text-body">المدفوع فوراً</label>
                    <div className="flex gap-2">
                      <input
                        id="cmp-paid"
                        dir="ltr"
                        type="number"
                        min="0"
                        step="any"
                        value={paidNow}
                        onChange={(e) => setPaidNow(e.target.value)}
                        className="field-control min-h-[42px] flex-1 rounded-xl px-3 text-right font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setPaidNow(String(totals.totalAmount))}
                        className="rounded-xl border hairline-divider bg-surface-subtle px-3 text-[11px] font-semibold text-accent whitespace-nowrap cursor-pointer"
                      >
                        كامل
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cmp-treasury" className="text-xs font-medium text-body">الصندوق / البنك</label>
                    <select id="cmp-treasury" value={treasuryAccountId} onChange={(e) => setTreasuryAccountId(e.target.value)} className="select-rtl min-h-[42px] w-full rounded-xl text-xs">
                      {cashAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>{acc.code} — {acc.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cmp-method" className="text-xs font-medium text-body">طريقة السداد</label>
                    <select id="cmp-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="select-rtl min-h-[42px] w-full rounded-xl text-xs">
                      <option value="نقدي">نقدي</option>
                      <option value="تحويل بنكي">تحويل بنكي</option>
                      <option value="بطاقة مدى / ائتمان">بطاقة مدى / ائتمان</option>
                      <option value="آجل">آجل</option>
                    </select>
                  </div>
                </>
              )}
              <div className="space-y-1">
                <label htmlFor="cmp-disc" className="text-xs font-medium text-body">خصم إضافي على المستند</label>
                <input id="cmp-disc" dir="ltr" type="number" min="0" step="any" value={extraDiscount} onChange={(e) => setExtraDiscount(e.target.value)} className="field-control min-h-[42px] w-full rounded-xl px-3 text-right font-mono text-xs" />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="cmp-notes" className="text-xs font-medium text-body">ملاحظات أو شروط الدفع</label>
                <input id="cmp-notes" maxLength={800} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="اختياري — تظهر في الطباعة والملف المصدّر" className="field-control min-h-[42px] w-full rounded-xl px-3 text-xs" />
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border hairline-divider bg-surface-subtle p-4 space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-subtle">المجموع الفرعي</span><span className="font-mono font-semibold text-heading">{totals.subtotal.toFixed(currency.minorUnits)}</span></div>
              <div className="flex justify-between"><span className="text-subtle">الخصم</span><span className="font-mono text-heading">{totals.discountAmount.toFixed(currency.minorUnits)}</span></div>
              <div className="flex justify-between"><span className="text-subtle">الضريبة ({Number(taxRate) || 0}%)</span><span className="font-mono text-heading">{totals.taxAmount.toFixed(currency.minorUnits)}</span></div>
              <div className="flex justify-between items-baseline border-t hairline-divider pt-2.5 text-sm font-bold text-heading">
                <span>الإجمالي النهائي</span>
                <MoneyText
                  amount={totals.totalAmount}
                  symbol={currency.symbol}
                  minorUnits={currency.minorUnits}
                  numeralStyle={numeralStyle}
                  symbolClassName="text-xs font-semibold text-accent"
                />
              </div>
              {meta.postsAccounting && (
                <p className="text-[11px] text-accent pt-1">
                  سيتم توليد قيد محاسبي متوازن وتحديث الأرصدة والمخزون تلقائياً في معاملة واحدة مانعة للتكرار.
                </p>
              )}
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-heading">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t hairline-divider px-5 py-3.5 bg-surface-subtle">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-[42px] rounded-xl border hairline-divider bg-surface px-4 text-xs font-semibold text-heading cursor-pointer disabled:opacity-50"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => void handleAction(true)}
            disabled={busy}
            className="min-h-[42px] rounded-xl border border-gold-soft bg-surface px-4 text-xs font-semibold text-heading hover:border-gold-400 cursor-pointer disabled:opacity-50"
          >
            حفظ كمسودة
          </button>
          <button
            type="button"
            onClick={() => void handleAction(false)}
            disabled={busy}
            className="surface-gold-cta min-h-[42px] rounded-xl px-6 text-xs sm:text-sm cursor-pointer disabled:opacity-50"
          >
            {busy ? 'جارٍ الترحيل...' : meta.postsAccounting ? 'إصدار وترحيل محاسبي آلي' : 'إصدار المستند'}
          </button>
        </div>
      </div>
    </div>
  );
}
