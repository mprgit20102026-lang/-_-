import { useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, FileSpreadsheet, Trash2, Users } from 'lucide-react';
import { CURRENCIES } from '../data/reference';
import { exportRowsToExcel } from '../lib/exportUtils';
import { deleteContact, saveContact } from '../services/erpStore';
import type { ContactRecord, ContactType, ErpWorkspaceData, PageId, WorkspacePreferences } from '../types/erp';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MoneyText } from '../components/MoneyText';

interface ContactsPageProps {
  user: User;
  workspace: ErpWorkspaceData;
  preferences: WorkspacePreferences;
  onNavigate: (page: PageId) => void;
  onRefresh: () => Promise<void>;
}

const CONTACT_LABELS: Record<ContactType, string> = {
  customer: 'عميل',
  supplier: 'مورد',
  both: 'عميل ومورد',
};

export function ContactsPage({ user, workspace, preferences, onRefresh }: ContactsPageProps) {
  const company = workspace.company!;
  const currency = CURRENCIES.find((c) => c.code === company.currencyCode) ?? CURRENCIES[0];

  const [filterType, setFilterType] = useState<'all' | ContactType>('all');
  const [type, setType] = useState<ContactType>('customer');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [taxId, setTaxId] = useState('');
  const [creditLimit, setCreditLimit] = useState('0');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactRecord | null>(null);

  const visibleContacts = workspace.contacts.filter(
    (c) => filterType === 'all' || c.type === filterType || c.type === 'both',
  );

  const totalReceivable = workspace.contacts
    .filter((c) => c.type === 'customer' || c.type === 'both')
    .reduce((s, c) => s + Math.max(0, c.balance), 0);
  const totalPayable = workspace.contacts
    .filter((c) => c.type === 'supplier')
    .reduce((s, c) => s + Math.max(0, c.balance), 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('أدخل اسم العميل أو المورد.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await saveContact({
        user,
        companyId: company.id,
        type,
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        taxId: taxId.trim(),
        creditLimit: Number(creditLimit) || 0,
        openingBalance: Number(openingBalance) || 0,
      });
      setName('');
      setPhone('');
      setEmail('');
      setTaxId('');
      setOpeningBalance('0');
      await onRefresh();
      setNotice('تمت إضافة الجهة بنجاح وربطها بالفواتير وكشوف الحسابات.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر الحفظ.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteContact(company.id, deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
      setNotice('تم حذف الجهة بنجاح.');
    } catch {
      setError('لا يمكن حذف عميل أو مورد له رصيد مفتوح.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 anim-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-heading">العملاء والموردون</h1>
          <p className="mt-1 text-xs sm:text-sm text-subtle">
            إدارة ملفات العملاء والموردين والأرصدة الجارية المرتبطة تلقائياً بالفواتير والسندات.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportRowsToExcel(
              'العملاء-والموردون.xlsx',
              'الجهات',
              workspace.contacts.map((c) => ({
                الاسم: c.name,
                النوع: CONTACT_LABELS[c.type],
                الهاتف: c.phone || '',
                البريد: c.email || '',
                الرقم_الضريبي: c.taxId || '',
                الرصيد: c.balance,
              })),
            )
          }
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border hairline-divider bg-surface-subtle px-4 text-xs font-semibold text-heading cursor-pointer self-start sm:self-auto"
        >
          <FileSpreadsheet className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <span>تصدير Excel</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="surface-royal rounded-2xl p-5">
          <p className="text-xs text-subtle">إجمالي ما لك (ذمم العملاء)</p>
          <p className="mt-1.5 text-2xl font-bold text-heading">
            <MoneyText amount={totalReceivable} symbol={currency.symbol} minorUnits={currency.minorUnits} numeralStyle={preferences.numeralStyle} symbolClassName="text-sm font-semibold text-accent" />
          </p>
        </div>
        <div className="surface-royal rounded-2xl p-5">
          <p className="text-xs text-subtle">إجمالي ما عليك (ذمم الموردين)</p>
          <p className="mt-1.5 text-2xl font-bold text-heading">
            <MoneyText amount={totalPayable} symbol={currency.symbol} minorUnits={currency.minorUnits} numeralStyle={preferences.numeralStyle} symbolClassName="text-sm font-semibold text-accent" />
          </p>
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
          <h2 className="text-base font-bold text-heading">إضافة عميل أو مورد</h2>
          <div className="segment-track grid grid-cols-3 gap-1 rounded-xl p-1">
            {(['customer', 'supplier', 'both'] as const).map((t) => (
              <button key={t} type="button" onClick={() => setType(t)} className={`min-h-[36px] rounded-lg text-[11px] cursor-pointer ${type === t ? 'segment-active' : 'segment-idle'}`}>
                {CONTACT_LABELS[t]}
              </button>
            ))}
          </div>
          <div className="space-y-1">
            <label htmlFor="c-name" className="text-xs text-body">الاسم الكامل / اسم الشركة</label>
            <input id="c-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="c-phone" className="text-xs text-body">الهاتف</label>
              <input id="c-phone" dir="ltr" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
            <div className="space-y-1">
              <label htmlFor="c-tax" className="text-xs text-body">الرقم الضريبي</label>
              <input id="c-tax" dir="ltr" maxLength={40} value={taxId} onChange={(e) => setTaxId(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="c-email" className="text-xs text-body">البريد الإلكتروني</label>
            <input id="c-email" dir="ltr" type="email" maxLength={160} value={email} onChange={(e) => setEmail(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right text-xs" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="c-open" className="text-xs text-body">رصيد افتتاحي</label>
              <input id="c-open" dir="ltr" type="number" step="any" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
            <div className="space-y-1">
              <label htmlFor="c-limit" className="text-xs text-body">حد الائتمان</label>
              <input id="c-limit" dir="ltr" type="number" min="0" step="any" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} className="field-control min-h-[40px] w-full rounded-xl px-3 text-right font-mono text-xs" />
            </div>
          </div>
          <button type="submit" disabled={busy} className="surface-gold-cta flex min-h-[42px] w-full items-center justify-center rounded-xl text-xs sm:text-sm cursor-pointer disabled:opacity-50">
            {busy ? 'جارٍ الحفظ...' : 'حفظ الجهة'}
          </button>
        </form>

        <div className="lg:col-span-8 surface-royal rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b hairline-divider">
            <h3 className="text-sm font-bold text-heading">السجل ({visibleContacts.length})</h3>
            <div className="segment-track flex items-center gap-1 rounded-lg p-1">
              {(['all', 'customer', 'supplier'] as const).map((t) => (
                <button key={t} type="button" onClick={() => setFilterType(t)} className={`min-h-[30px] rounded-md px-3 text-[11px] cursor-pointer ${filterType === t ? 'segment-active' : 'segment-idle'}`}>
                  {t === 'all' ? 'الكل' : CONTACT_LABELS[t]}
                </button>
              ))}
            </div>
          </div>
          {visibleContacts.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Users className="mx-auto h-7 w-7 text-accent" aria-hidden="true" />
              <p className="text-sm font-bold text-heading">لا توجد جهات مسجلة بعد</p>
              <p className="text-xs text-subtle">أضف أول عميل أو مورد لربطه مباشرة بالفواتير وكشوف الحسابات.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-xs">
                <thead className="bg-surface-subtle text-subtle">
                  <tr>
                    <th className="py-2.5 px-4 text-right">الاسم</th>
                    <th className="py-2.5 px-4 text-right">النوع</th>
                    <th className="py-2.5 px-4 text-right">الهاتف</th>
                    <th className="py-2.5 px-4 text-left">الرصيد الحالي</th>
                    <th className="py-2.5 px-4 text-center w-14">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-divider">
                  {visibleContacts.map((c) => (
                    <tr key={c.id} className="hover:bg-surface-subtle/50">
                      <td className="py-3 px-4 font-semibold text-heading">{c.name}</td>
                      <td className="py-3 px-4 text-subtle">{CONTACT_LABELS[c.type]}</td>
                      <td className="py-3 px-4 font-mono text-body" dir="ltr">{c.phone || '—'}</td>
                      <td className="py-3 px-4 text-left font-mono font-bold text-heading">
                        {c.balance.toFixed(currency.minorUnits)} {currency.symbol}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          disabled={c.balance !== 0}
                          onClick={() => setDeleteTarget(c)}
                          title={c.balance !== 0 ? 'لا يمكن حذف جهة برصيد مفتوح' : 'حذف'}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="تأكيد حذف الجهة"
        description={`هل تريد حذف «${deleteTarget?.name}» من سجل العملاء والموردين؟`}
        confirmLabel="حذف"
        danger
        busy={busy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
