import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Image as ImageIcon, Printer, X } from 'lucide-react';
import { CURRENCIES, INVOICE_TEMPLATES } from '../data/reference';
import { DOCUMENT_TYPE_META } from '../lib/erpEngine';
import { exportElementToPng, exportRowsToExcel, printElementHtml } from '../lib/exportUtils';
import type { CommercialDocumentRecord, CompanyRecord, NumeralStyle } from '../types/erp';
import { MoneyText } from './MoneyText';

interface PrintableDocumentModalProps {
  doc: CommercialDocumentRecord | null;
  company: CompanyRecord;
  numeralStyle: NumeralStyle;
  onClose: () => void;
}

export function PrintableDocumentModal({
  doc,
  company,
  numeralStyle,
  onClose,
}: PrintableDocumentModalProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!doc) return null;

  const meta = DOCUMENT_TYPE_META[doc.docType];
  const tpl = INVOICE_TEMPLATES.find((t) => t.id === doc.templateId) ?? INVOICE_TEMPLATES[0];
  const currency = CURRENCIES.find((c) => c.code === doc.currencyCode) ?? CURRENCIES[0];

  const isDarkHeader = tpl.headerStyle === 'royal' || tpl.headerStyle === 'gold';
  const headerBg =
    tpl.headerStyle === 'royal'
      ? '#0a162e'
      : tpl.headerStyle === 'gold'
        ? '#10203d'
        : tpl.headerStyle === 'classic'
          ? '#eff6ff'
          : '#f8fafc';

  const handlePrint = () => {
    if (!sheetRef.current) return;
    printElementHtml(sheetRef.current, `${meta.label} ${doc.docNumber}`);
  };

  const handlePng = async () => {
    if (!sheetRef.current) return;
    setBusy('png');
    setStatusMsg(null);
    try {
      await exportElementToPng(sheetRef.current, `${doc.docNumber}.png`);
      setStatusMsg('تم تصدير صورة المستند بدقة عالية بنجاح.');
    } catch {
      setStatusMsg('تعذر تصدير الصورة في هذا المتصفح.');
    } finally {
      setBusy(null);
    }
  };

  const handleExcel = () => {
    exportRowsToExcel(
      `${doc.docNumber}.xlsx`,
      meta.shortLabel,
      doc.lines.map((line, i) => ({
        '#': i + 1,
        البند: line.description,
        الوحدة: line.unit,
        الكمية: line.qty,
        السعر: line.unitPrice,
        الخصم: line.discount,
        الإجمالي: line.lineTotal,
      })),
    );
    setStatusMsg('تم تصدير ملف Excel بنجاح.');
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/70 p-3 sm:p-6 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة ${meta.label} ${doc.docNumber}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl surface-royal rounded-2xl border-gold-soft overflow-hidden my-auto anim-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b hairline-divider px-4 py-3 sm:px-6 bg-surface-subtle">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-bold text-heading truncate">
              {meta.label} · {doc.docNumber}
            </span>
            <span className="text-[11px] text-subtle">({tpl.name})</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border hairline-divider bg-surface px-3 text-xs font-semibold text-heading hover:border-gold-soft cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>طباعة / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => void handlePng()}
              disabled={busy === 'png'}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border hairline-divider bg-surface px-3 text-xs font-semibold text-heading hover:border-gold-soft cursor-pointer disabled:opacity-50"
            >
              <ImageIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>{busy === 'png' ? 'جارٍ التصدير...' : 'صورة PNG'}</span>
            </button>
            <button
              type="button"
              onClick={handleExcel}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border hairline-divider bg-surface px-3 text-xs font-semibold text-heading hover:border-gold-soft cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-subtle hover:bg-surface cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 px-6 py-2 text-xs text-accent border-b hairline-divider bg-surface-subtle">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="max-h-[78svh] overflow-y-auto p-4 sm:p-6 bg-slate-200/60 dark:bg-slate-900/50">
          <div
            ref={sheetRef}
            className="mx-auto max-w-[760px] rounded-xl bg-white text-slate-900 shadow-xl overflow-hidden border border-slate-200"
          >
            <div
              className="px-6 py-5 flex flex-wrap items-center justify-between gap-4 border-b-4"
              style={{
                backgroundColor: headerBg,
                color: isDarkHeader ? '#f4f7fc' : '#0f172a',
                borderColor: tpl.accentHex,
              }}
            >
              <div className="space-y-0.5">
                <p className="text-lg font-bold">{company.name}</p>
                <p className="text-xs opacity-80">{company.branchName}</p>
                {company.taxId && (
                  <p className="text-[11px] opacity-80">الرقم الضريبي: {company.taxId}</p>
                )}
              </div>
              <div className="text-left space-y-0.5">
                <p className="text-base font-bold">{meta.label}</p>
                <p className="font-mono text-xs font-semibold opacity-90">{doc.docNumber}</p>
                <p className="text-[11px] opacity-75">التاريخ: {doc.date}</p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border-b border-slate-200 pb-4">
                <div>
                  <p className="text-slate-500">الجهة / الطرف المقابل</p>
                  <p className="mt-1 font-bold text-slate-900">
                    {doc.contactName || 'عميل نقدي / غير محدد'}
                  </p>
                  {doc.contactTaxId && (
                    <p className="mt-0.5 text-slate-600">الرقم الضريبي: {doc.contactTaxId}</p>
                  )}
                </div>
                <div className="sm:text-left">
                  <p className="text-slate-500">تفاصيل السداد</p>
                  <p className="mt-1 font-semibold text-slate-800">
                    {doc.paymentMethod || 'آجل / نقدي'} · استحقاق: {doc.dueDate || doc.date}
                  </p>
                  <p className="mt-0.5 text-slate-600">
                    العملة: {currency.name} ({currency.symbol})
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b-2 border-slate-200 text-slate-700 bg-slate-50">
                      <th className="py-2.5 px-2 text-right font-bold">#</th>
                      <th className="py-2.5 px-2 text-right font-bold">البند / الوصف</th>
                      <th className="py-2.5 px-2 text-center font-bold">الكمية</th>
                      <th className="py-2.5 px-2 text-center font-bold">السعر</th>
                      <th className="py-2.5 px-2 text-center font-bold">الخصم</th>
                      <th className="py-2.5 px-2 text-left font-bold">الإجمالي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {doc.lines.map((line, idx) => (
                      <tr key={line.id || idx}>
                        <td className="py-2.5 px-2 font-mono text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-2 font-medium text-slate-900">
                          {line.description}
                          <span className="text-[11px] text-slate-500 mr-1">({line.unit})</span>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono">{line.qty}</td>
                        <td className="py-2.5 px-2 text-center font-mono">{line.unitPrice.toFixed(currency.minorUnits)}</td>
                        <td className="py-2.5 px-2 text-center font-mono">{line.discount.toFixed(currency.minorUnits)}</td>
                        <td className="py-2.5 px-2 text-left font-mono font-semibold">
                          {line.lineTotal.toFixed(currency.minorUnits)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-t border-slate-200 pt-4">
                <div className="text-xs text-slate-600 space-y-1 max-w-sm">
                  {doc.notes && (
                    <p>
                      <span className="font-bold text-slate-800">ملاحظات: </span>
                      {doc.notes}
                    </p>
                  )}
                  {doc.terms && (
                    <p>
                      <span className="font-bold text-slate-800">الشروط: </span>
                      {doc.terms}
                    </p>
                  )}
                </div>

                <div className="w-full sm:w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">المجموع الفرعي</span>
                    <span className="font-mono">{doc.subtotal.toFixed(currency.minorUnits)}</span>
                  </div>
                  {doc.discountAmount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">خصم إضافي</span>
                      <span className="font-mono text-rose-600">-{doc.discountAmount.toFixed(currency.minorUnits)}</span>
                    </div>
                  )}
                  {doc.taxAmount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">الضريبة ({doc.taxRate}%)</span>
                      <span className="font-mono">{doc.taxAmount.toFixed(currency.minorUnits)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline border-t-2 border-slate-300 pt-2 text-sm font-bold text-slate-900">
                    <span>الإجمالي النهائي</span>
                    <MoneyText
                      amount={doc.totalAmount}
                      symbol={currency.symbol}
                      minorUnits={currency.minorUnits}
                      numeralStyle={numeralStyle}
                      symbolClassName="text-xs font-semibold text-slate-600"
                    />
                  </div>
                  {meta.postsAccounting && (
                    <div className="flex justify-between text-[11px] text-slate-600 pt-1">
                      <span>المدفوع: {doc.paidAmount.toFixed(currency.minorUnits)}</span>
                      <span className="font-semibold text-slate-800">
                        المتبقي: {doc.remainingAmount.toFixed(currency.minorUnits)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
