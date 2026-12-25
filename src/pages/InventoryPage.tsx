import { useState } from 'react';
import type { User } from 'firebase/auth';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Package, Trash2 } from 'lucide-react';
import { CURRENCIES } from '../data/reference';
import { exportRowsToExcel } from '../lib/exportUtils';
import { deleteProduct, saveProduct } from '../services/erpStore';
import type { ErpWorkspaceData, ProductRecord, WorkspacePreferences } from '../types/erp';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface InventoryPageProps {
  user: User;
  workspace: ErpWorkspaceData;
  preferences: WorkspacePreferences;
  onRefresh: () => Promise<void>;
}

export function InventoryPage({ user, workspace, onRefresh }: InventoryPageProps) {
  const company = workspace.company!;
  const currency = CURRENCIES.find((c) => c.code === company.currencyCode) ?? CURRENCIES[0];

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [unit, setUnit] = useState('قطعة');
  const [salePrice, setSalePrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stockQty, setStockQty] = useState('0');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [trackInventory, setTrackInventory] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductRecord | null>(null);

  const inventoryValue = workspace.products.reduce(
    (s, p) => s + (p.trackInventory ? Math.max(0, p.stockQty) * p.costPrice : 0),
    0,
  );
  const lowStockCount = workspace.products.filter(
    (p) => p.trackInventory && p.stockQty <= p.reorderLevel,
  ).length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('أدخل اسم الصنف أو الخدمة.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await saveProduct({
        user,
        companyId: company.id,
        name: name.trim(),
        sku: sku.trim(),
        barcode: barcode.trim(),
        unit: unit.trim() || 'قطعة',
        salePrice: Number(salePrice) || 0,
        costPrice: Number(costPrice) || 0,
        stockQty: Number(stockQty) || 0,
        reorderLevel: Number(reorderLevel) || 0,
        trackInventory,
      });
      setName('');
      setSku('');
      setBarcode('');
      setSalePrice('');
      setCostPrice('');
      setStockQty('0');
      await onRefresh();
      setNotice('تمت إضافة الصنف وربطه تلقائياً بالفواتير والمخزون.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الصنف.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteProduct(company.id, deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
      setNotice('تم حذف الصنف بنجاح.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 anim-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-heading">المخزون والمنتجات</h1>
          <p className="mt-1 text-xs sm:text-sm text-subtle">
            ترتبط كميات الأصناف وتكلفتها تلقائياً بفواتير المبيعات والمشتريات والإشعارات الدائنة والمدينة.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportRowsToExcel(
              'جرد-المخزون.xlsx',
              'المخزون',
              workspace.products.map((p) => ({
                الصنف: p.name,
                الرمز: p.sku || '',
                الباركود: p.barcode || '',
                الوحدة: p.unit,
                سعر_البيع: p.salePrice,
                التكلفة: p.costPrice,
                الكمية: p.stockQty,
                قيمة_المخزون: p.stockQty * p.costPrice,
              })),
            )
          }
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border hairline-divider bg-surface-subtle px-4 text-xs font-semibold text-heading cursor-pointer self-start sm:self-auto"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>تصدير الجرد Excel</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="surface-royal rounded-2xl p-4">
          <p className="text-xs text-subtle">عدد الأصناف المعرّفة</p>
          <p className="mt-1.5 text-2xl font-bold text-heading font-mono">{workspace.products.length}</p>
        </div>
        <div className="surface-royal rounded-2xl p-4">
          <p className="text-xs text-subtle">قيمة المخزون بالتكلفة</p>
          <p className="mt-1.5 text-2xl font-bold text-heading font-mono">
            {inventoryValue.toFixed(currency.minorUnits)} <span className="text-xs font-semibold text-accent">{currency.symbol}</span>
          </p>
        </div>
        <div className="surface-royal rounded-2xl p-4">
          <p className="text-xs text-subtle">تنبيهات حد إعادة الطلب</p>
          <p className="mt-1.5 text-2xl font-bold text-accent font-mono">{lowStockCount}</p>
        </div>
      </div>

      {notice && (
        <div role="status" className="surface-royal flex items-center gap-2 rounded-xl border border-emerald-500/40 px-4 py-3 text-xs font-semibold text-heading">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="surface-royal rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-heading">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={(e) => void handleSave(e)} className="lg:col-span-4 surface-royal rounded-2xl p-5 space-y-3.5">
          <h2 className="text-base font-bold text-heading">إضافة صنف أو خدمة</h2>
          <div className="space-y-1">
            <label htmlFor="p-name" className="text-xs text-body">اسم الصنف</label>
            <input id="p-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="p-sku" className="text-xs text-body">الرمز (SKU)</label>
              <input id="p-sku" dir="ltr" maxLength={40} value={sku} onChange={(e) => setSku(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
            <div className="space-y-1">
              <label htmlFor="p-bc" className="text-xs text-body">الباركود</label>
              <input id="p-bc" dir="ltr" maxLength={64} value={barcode} onChange={(e) => setBarcode(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="p-sale" className="text-xs text-body">سعر البيع</label>
              <input id="p-sale" dir="ltr" type="number" min="0" step="any" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
            <div className="space-y-1">
              <label htmlFor="p-cost" className="text-xs text-body">سعر التكلفة</label>
              <input id="p-cost" dir="ltr" type="number" min="0" step="any" value={costPrice} onChange={(e) => setCostPrice(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <label htmlFor="p-unit" className="text-xs text-body">الوحدة</label>
              <input id="p-unit" maxLength={30} value={unit} onChange={(e) => setUnit(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-2.5 text-xs" />
            </div>
            <div className="space-y-1">
              <label htmlFor="p-qty" className="text-xs text-body">الكمية</label>
              <input id="p-qty" dir="ltr" type="number" step="any" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-2.5 text-right font-mono text-xs" />
            </div>
            <div className="space-y-1">
              <label htmlFor="p-re" className="text-xs text-body">حد الطلب</label>
              <input id="p-re" dir="ltr" type="number" min="0" step="any" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-2.5 text-right font-mono text-xs" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-body cursor-pointer">
            <input type="checkbox" checked={trackInventory} onChange={(e) => setTrackInventory(e.target.checked)} className="rounded accent-amber-500" />
            <span>تتبع الكمية وتكلفة البضاعة المباعة تلقائياً</span>
          </label>
          <button type="submit" disabled={busy} className="surface-gold-cta flex min-h-[42px] w-full items-center justify-center rounded-xl text-xs sm:text-sm cursor-pointer disabled:opacity-50">
            {busy ? 'جارٍ الحفظ...' : 'إضافة الصنف'}
          </button>
        </form>

        <div className="lg:col-span-8 surface-royal rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b hairline-divider">
            <h3 className="text-sm font-bold text-heading">قائمة الأصناف والمخزون ({workspace.products.length})</h3>
          </div>
          {workspace.products.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Package className="mx-auto h-7 w-7 text-accent" aria-hidden="true" />
              <p className="text-sm font-bold text-heading">لا توجد أصناف مسجلة بعد</p>
              <p className="text-xs text-subtle">أضف منتجاتك أو خدماتك لاستخدامها مباشرة في الفواتير وحساب الأرباح بدقة.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-xs">
                <thead className="bg-surface-subtle text-subtle">
                  <tr>
                    <th className="py-2.5 px-4 text-right">الصنف</th>
                    <th className="py-2.5 px-4 text-right">الرمز / الباركود</th>
                    <th className="py-2.5 px-4 text-left">سعر البيع</th>
                    <th className="py-2.5 px-4 text-left">التكلفة</th>
                    <th className="py-2.5 px-4 text-center">المتوفر</th>
                    <th className="py-2.5 px-4 text-center w-14">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-divider">
                  {workspace.products.map((p) => {
                    const low = p.trackInventory && p.stockQty <= p.reorderLevel;
                    return (
                      <tr key={p.id} className="hover:bg-surface-subtle/50">
                        <td className="py-3 px-4 font-semibold text-heading">
                          {p.name}
                          <span className="text-[11px] font-normal text-subtle mr-1.5">({p.unit})</span>
                        </td>
                        <td className="py-3 px-4 font-mono text-subtle">{p.sku || p.barcode || '—'}</td>
                        <td className="py-3 px-4 text-left font-mono font-semibold text-heading">{p.salePrice.toFixed(currency.minorUnits)}</td>
                        <td className="py-3 px-4 text-left font-mono text-body">{p.costPrice.toFixed(currency.minorUnits)}</td>
                        <td className="py-3 px-4 text-center font-mono">
                          {p.trackInventory ? (
                            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold ${low ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'text-heading'}`}>
                              {low && <AlertTriangle className="h-3 w-3" aria-hidden="true" />}
                              {p.stockQty}
                            </span>
                          ) : (
                            <span className="text-subtle">خدمة</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            aria-label={`حذف ${p.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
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
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="تأكيد حذف الصنف"
        description={`هل تريد حذف الصنف «${deleteTarget?.name}» من سجل المخزون؟`}
        confirmLabel="حذف الصنف"
        danger
        busy={busy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
